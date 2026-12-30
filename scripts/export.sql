SELECT json_build_object(
 'version',324,
 'commit','f935da85c2645e66705c8934b056aa18a6d90952',
 'sha256','e198b803878417fe62ea8c7fc3b206d59ff8adb8ea4ff663ffb9a9ed88171453',
 'books',(SELECT json_agg(row_to_json(b) ORDER BY book_id) FROM public.book b),
 'dependencies',(SELECT json_agg(row_to_json(d) ORDER BY book_id,prerequisite_id) FROM public.dependency d),
 'sources',(SELECT json_agg(json_build_object('book_id',bs.book_id,'source_filename',ib.source_filename,'row',ir.source_row_number,'import_row_id',ir.import_row_id) ORDER BY bs.book_id,ib.source_filename,ir.source_row_number) FROM public.book_source bs JOIN public.import_row ir USING(import_row_id) JOIN public.import_batch ib USING(batch_id))
);
