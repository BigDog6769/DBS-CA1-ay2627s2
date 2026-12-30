--
-- PostgreSQL database dump
--

\restrict I7YwHmInbeZSt2BKphrrEIjvrReg3oBeG3KPkjhBxlSZpP6ElruyptbN3NV2gEd

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

-- Started on 2026-12-31 02:35:40

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 247 (class 1255 OID 284921)
-- Name: create_comment(integer, integer, text, integer); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.create_comment(IN p_review_id integer, IN p_member_id integer, IN p_comment_text text, IN p_parent_comment_id integer DEFAULT NULL::integer)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_review_author_id INTEGER;
    v_parent_review_id INTEGER;
BEGIN
    IF p_comment_text IS NULL OR TRIM(p_comment_text) = '' THEN
        RAISE EXCEPTION 'Comment text cannot be empty.';
    END IF;

    -- Verify review exists and get its author
    SELECT member_id INTO v_review_author_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review ID % does not exist.', p_review_id;
    END IF;

    -- Top-level comment rule: review author cannot create a top-level comment on their own review
    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = v_review_author_id THEN
            RAISE EXCEPTION 'Review authors cannot post top-level comments on their own review.';
        END IF;
    ELSE
        -- Reply rule: parent comment must exist and belong to the same review
        SELECT review_id INTO v_parent_review_id
        FROM public.comment
        WHERE id = p_parent_comment_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Parent comment ID % does not exist.', p_parent_comment_id;
        END IF;

        IF v_parent_review_id <> p_review_id THEN
            RAISE EXCEPTION 'Parent comment does not belong to Review ID %.', p_review_id;
        END IF;
    END IF;

    INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text, created_at)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, TRIM(p_comment_text), CURRENT_TIMESTAMP);
END;
$$;


--
-- TOC entry 250 (class 1255 OID 284924)
-- Name: create_review(integer, integer, integer, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.create_review(IN p_member_id integer, IN p_product_id integer, IN p_rating integer, IN p_review_text text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_has_completed_order BOOLEAN;
BEGIN
    -- Validate inputs
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    IF p_review_text IS NULL OR TRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    -- Check if member purchased this product in a COMPLETED order
    SELECT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) INTO v_has_completed_order;

    IF NOT v_has_completed_order THEN
        RAISE EXCEPTION 'You can only review products from completed orders.';
    END IF;

    -- Prevent duplicate review for the same product by the same member
    IF EXISTS (
        SELECT 1 FROM public.review
        WHERE member_id = p_member_id AND product_id = p_product_id
    ) THEN
        RAISE EXCEPTION 'You have already reviewed this product.';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text, last_updated)
    VALUES (p_member_id, p_product_id, p_rating, TRIM(p_review_text), CURRENT_TIMESTAMP);
END;
$$;


--
-- TOC entry 249 (class 1255 OID 284923)
-- Name: delete_comment(integer, integer); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.delete_comment(IN p_comment_id integer, IN p_member_id integer)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_owner_id INTEGER;
BEGIN
    SELECT member_id INTO v_owner_id
    FROM public.comment
    WHERE id = p_comment_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment ID % does not exist.', p_comment_id;
    END IF;

    IF v_owner_id <> p_member_id THEN
        RAISE EXCEPTION 'You are not authorized to delete another member''s comment.';
    END IF;

    DELETE FROM public.comment
    WHERE id = p_comment_id;
END;
$$;


--
-- TOC entry 234 (class 1255 OID 284926)
-- Name: delete_review(integer, integer); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.delete_review(IN p_review_id integer, IN p_member_id integer)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_owner_id INTEGER;
BEGIN
    SELECT member_id INTO v_owner_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review ID % does not exist.', p_review_id;
    END IF;

    IF v_owner_id <> p_member_id THEN
        RAISE EXCEPTION 'You are not authorized to delete another member''s review.';
    END IF;

    DELETE FROM public.review
    WHERE id = p_review_id;
END;
$$;


--
-- TOC entry 248 (class 1255 OID 284922)
-- Name: get_comments(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_comments(p_review_id integer) RETURNS TABLE(id integer, review_id integer, member_id integer, username character varying, parent_comment_id integer, comment_text text, created_at timestamp without time zone, depth integer, sort_path integer[])
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    WITH RECURSIVE comment_tree AS (
        -- Base case: top-level comments
        SELECT
            c.id,
            c.review_id,
            c.member_id,
            m.username,
            c.parent_comment_id,
            c.comment_text,
            c.created_at,
            0 AS depth,
            ARRAY[c.id] AS sort_path
        FROM public.comment c
        JOIN public.member m ON c.member_id = m.id
        WHERE c.review_id = p_review_id
          AND c.parent_comment_id IS NULL

        UNION ALL

        -- Recursive step: replies to existing comments
        SELECT
            child.id,
            child.review_id,
            child.member_id,
            m.username,
            child.parent_comment_id,
            child.comment_text,
            child.created_at,
            parent.depth + 1 AS depth,
            parent.sort_path || child.id AS sort_path
        FROM public.comment child
        JOIN public.member m ON child.member_id = m.id
        JOIN comment_tree parent ON child.parent_comment_id = parent.id
        WHERE child.review_id = p_review_id
    )
    SELECT
        ct.id,
        ct.review_id,
        ct.member_id,
        ct.username,
        ct.parent_comment_id,
        ct.comment_text,
        ct.created_at,
        ct.depth,
        ct.sort_path
    FROM comment_tree ct
    ORDER BY ct.sort_path;
END;
$$;


--
-- TOC entry 235 (class 1255 OID 284927)
-- Name: get_reviews(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews(p_member_id integer) RETURNS TABLE(id integer, product_id integer, product_name character varying, rating integer, review_text text, last_updated timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        r.id,
        r.product_id,
        p.name AS product_name,
        r.rating,
        r.review_text,
        r.last_updated
    FROM public.review r
    JOIN public.product p ON r.product_id = p.id
    WHERE r.member_id = p_member_id
    ORDER BY r.last_updated DESC;
END;
$$;


--
-- TOC entry 251 (class 1255 OID 284974)
-- Name: get_sale_order_summary(date, date, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_sale_order_summary(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_product_type text DEFAULT NULL::text, p_gender text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_age_group text DEFAULT NULL::text, p_sort_by text DEFAULT 'latest'::text) RETURNS TABLE(order_id integer, order_date text, customer_name text, gender text, age_group text, product_name text, category text, qty numeric, unit_price numeric, total_amount numeric, status text, total_orders bigint, total_revenue numeric, total_customers bigint, avg_order_value numeric)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    WITH filtered AS (
        SELECT
            so.id                                                AS f_order_id,
            so.order_datetime                                    AS f_order_datetime,
            TO_CHAR(so.order_datetime, 'YYYY-MM-DD')             AS f_order_date,
            m.id                                                 AS f_member_id,
            m.username::TEXT                                     AS f_customer_name,
            m.gender::TEXT                                       AS f_gender,
            CASE
                WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) BETWEEN 18 AND 25 THEN '18-25'
                WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) BETWEEN 26 AND 35 THEN '26-35'
                WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) BETWEEN 36 AND 50 THEN '36-50'
                WHEN DATE_PART('year', AGE(CURRENT_DATE, m.dob)) >= 51             THEN '51+'
                ELSE 'Unknown'
            END                                                  AS f_age_group,
            p.name::TEXT                                         AS f_product_name,
            p.product_type::TEXT                                 AS f_category,
            soi.quantity                                         AS f_qty,
            p.unit_price                                         AS f_unit_price,
            (soi.quantity * p.unit_price)                        AS f_total_amount,
            so.status::TEXT                                      AS f_status
        FROM public.sale_order so
        JOIN public.member m            ON m.id = so.member_id
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        JOIN public.product p           ON p.id = soi.product_id
        WHERE
            (p_start_date   IS NULL OR so.order_datetime::DATE >= p_start_date)
            AND (p_end_date IS NULL OR so.order_datetime::DATE <= p_end_date)
            AND (p_product_type IS NULL OR p_product_type = '' OR LOWER(p.product_type) = LOWER(p_product_type))
            AND (p_gender       IS NULL OR p_gender = ''       OR UPPER(m.gender)       = UPPER(p_gender))
            AND (p_status       IS NULL OR p_status = ''       OR UPPER(so.status)      = UPPER(p_status))
    ),
    age_filtered AS (
        SELECT *
        FROM filtered
        WHERE (p_age_group IS NULL OR p_age_group = '' OR f_age_group = p_age_group)
    ),
    totals AS (
        SELECT
            COUNT(DISTINCT f_order_id)  AS t_orders,
            COALESCE(SUM(f_total_amount), 0) AS t_revenue,
            COUNT(DISTINCT f_member_id) AS t_customers,
            CASE
                WHEN COUNT(DISTINCT f_order_id) > 0
                THEN ROUND(COALESCE(SUM(f_total_amount), 0) / COUNT(DISTINCT f_order_id), 2)
                ELSE 0
            END AS t_aov
        FROM age_filtered
    )
    SELECT
        af.f_order_id,
        af.f_order_date,
        af.f_customer_name,
        af.f_gender,
        af.f_age_group,
        af.f_product_name,
        af.f_category,
        af.f_qty,
        af.f_unit_price,
        af.f_total_amount,
        af.f_status,
        t.t_orders,
        t.t_revenue,
        t.t_customers,
        t.t_aov
    FROM age_filtered af
    CROSS JOIN totals t
	ORDER BY
	    CASE WHEN p_sort_by IN ('latest', 'order_date')          THEN af.f_order_datetime END DESC,
	    CASE WHEN p_sort_by = 'oldest'                           THEN af.f_order_datetime END ASC,
	    CASE WHEN p_sort_by IN ('highest_total', 'total_amount') THEN af.f_total_amount   END DESC,
	    CASE WHEN p_sort_by = 'lowest_total'                     THEN af.f_total_amount   END ASC,
	    CASE WHEN p_sort_by = 'highest_qty'                      THEN af.f_qty            END DESC,
	    CASE WHEN p_sort_by = 'customer_name'                    THEN LOWER(af.f_customer_name) END ASC,
	    CASE WHEN p_sort_by = 'status'                           THEN af.f_status         END ASC,
	    af.f_order_id DESC;
END;
$$;


--
-- TOC entry 233 (class 1255 OID 284925)
-- Name: update_review(integer, integer, integer, text); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.update_review(IN p_review_id integer, IN p_member_id integer, IN p_rating integer, IN p_review_text text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_owner_id INTEGER;
BEGIN
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    IF p_review_text IS NULL OR TRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    SELECT member_id INTO v_owner_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review ID % does not exist.', p_review_id;
    END IF;

    IF v_owner_id <> p_member_id THEN
        RAISE EXCEPTION 'You are not authorized to update another member''s review.';
    END IF;

    UPDATE public.review
    SET rating = p_rating,
        review_text = TRIM(p_review_text),
        last_updated = CURRENT_TIMESTAMP
    WHERE id = p_review_id;
END;
$$;


--
-- TOC entry 232 (class 1259 OID 284689)
-- Name: comment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comment (
    id integer NOT NULL,
    review_id integer NOT NULL,
    member_id integer NOT NULL,
    parent_comment_id integer,
    comment_text text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 231 (class 1259 OID 284688)
-- Name: comment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5087 (class 0 OID 0)
-- Dependencies: 231
-- Name: comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.comment_id_seq OWNED BY public.comment.id;


--
-- TOC entry 222 (class 1259 OID 284429)
-- Name: member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(50) NOT NULL,
    dob date NOT NULL,
    password character varying(255) NOT NULL,
    role integer NOT NULL,
    gender character(1) NOT NULL
);


--
-- TOC entry 221 (class 1259 OID 284428)
-- Name: member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5088 (class 0 OID 0)
-- Dependencies: 221
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 220 (class 1259 OID 284421)
-- Name: member_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


--
-- TOC entry 219 (class 1259 OID 284420)
-- Name: member_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_role_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5089 (class 0 OID 0)
-- Dependencies: 219
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 224 (class 1259 OID 284452)
-- Name: product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product (
    id integer NOT NULL,
    name character varying(255),
    description text,
    unit_price numeric NOT NULL,
    stock_quantity numeric DEFAULT 0 NOT NULL,
    country character varying(100),
    product_type character varying(50),
    image_url character varying(255) DEFAULT '/images/product.png'::character varying,
    manufactured_on timestamp without time zone
);


--
-- TOC entry 223 (class 1259 OID 284451)
-- Name: product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5090 (class 0 OID 0)
-- Dependencies: 223
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 230 (class 1259 OID 284660)
-- Name: review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review (
    id integer NOT NULL,
    member_id integer NOT NULL,
    product_id integer NOT NULL,
    rating integer NOT NULL,
    review_text text NOT NULL,
    last_updated timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT review_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- TOC entry 229 (class 1259 OID 284659)
-- Name: review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5091 (class 0 OID 0)
-- Dependencies: 229
-- Name: review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_id_seq OWNED BY public.review.id;


--
-- TOC entry 226 (class 1259 OID 284466)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


--
-- TOC entry 225 (class 1259 OID 284465)
-- Name: sale_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5092 (class 0 OID 0)
-- Dependencies: 225
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 228 (class 1259 OID 284480)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


--
-- TOC entry 227 (class 1259 OID 284479)
-- Name: sale_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5093 (class 0 OID 0)
-- Dependencies: 227
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 4903 (class 2604 OID 284692)
-- Name: comment id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment ALTER COLUMN id SET DEFAULT nextval('public.comment_id_seq'::regclass);


--
-- TOC entry 4895 (class 2604 OID 284432)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 4894 (class 2604 OID 284424)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 4896 (class 2604 OID 284455)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 4901 (class 2604 OID 284663)
-- Name: review id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN id SET DEFAULT nextval('public.review_id_seq'::regclass);


--
-- TOC entry 4899 (class 2604 OID 284469)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 4900 (class 2604 OID 284483)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 4925 (class 2606 OID 284702)
-- Name: comment comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_pkey PRIMARY KEY (id);


--
-- TOC entry 4909 (class 2606 OID 284445)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 4911 (class 2606 OID 284441)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 4907 (class 2606 OID 284427)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 4913 (class 2606 OID 284443)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 4915 (class 2606 OID 284464)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 4921 (class 2606 OID 284675)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 4919 (class 2606 OID 284491)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4917 (class 2606 OID 284473)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 4923 (class 2606 OID 284677)
-- Name: review uq_member_product_review; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT uq_member_product_review UNIQUE (member_id, product_id);


--
-- TOC entry 4932 (class 2606 OID 284708)
-- Name: comment fk_comment_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT fk_comment_member FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4933 (class 2606 OID 284713)
-- Name: comment fk_comment_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT fk_comment_parent FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id) ON DELETE CASCADE;


--
-- TOC entry 4934 (class 2606 OID 284703)
-- Name: comment fk_comment_review; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT fk_comment_review FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;


--
-- TOC entry 4926 (class 2606 OID 284446)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 4930 (class 2606 OID 284678)
-- Name: review fk_review_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT fk_review_member FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4931 (class 2606 OID 284683)
-- Name: review fk_review_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES public.product(id) ON DELETE CASCADE;


--
-- TOC entry 4928 (class 2606 OID 284497)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4929 (class 2606 OID 284492)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 4927 (class 2606 OID 284474)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


-- Completed on 2026-12-31 02:35:40

--
-- PostgreSQL database dump complete
--

\unrestrict I7YwHmInbeZSt2BKphrrEIjvrReg3oBeG3KPkjhBxlSZpP6ElruyptbN3NV2gEd

