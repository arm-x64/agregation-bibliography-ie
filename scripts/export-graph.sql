SELECT json_build_object(
 'checkpoint',324,'step',325,
 'commit','f56fb6fe8188a51cc9ff9bed09769e7503484c82',
 'dependencies',(SELECT json_agg(row_to_json(d) ORDER BY book_id,prerequisite_id) FROM public.dependency d),
 'pairs',(SELECT count(*) FROM public.book_closure),
 'depth',(SELECT max(depth) FROM public.book_graph_stats)
);
