SELECT json_agg(json_build_array(book_id,prerequisite_id) ORDER BY book_id,prerequisite_id)
FROM public.book_closure;
