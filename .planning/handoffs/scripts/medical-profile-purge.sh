#!/bin/bash
S=$(dirname "$0")
for t in o:83d6f698-2623-49e5-9188-ad3326198cfa o:71bd9aa6-9e16-48e9-9821-e525478e48f0; do
 for p in med-b2-fixed2048 med-c2-struct2048 med-d2-qrd2048; do
  after=NULL; i=0
  while :; do
   r=$($S/rw.sh "select documents, chunks, chunks_with_vector, parents, table_rows, next_after, has_more from public.rag_chunking_purge_batch('$t','profile','$p','general',NULL,$after,20,true);" 200)
   echo "$(date +%T) $t $p b$i $r" >> $S/purge.log
   if ! echo "$r" | jq -e '.[0] | has("has_more")' >/dev/null 2>&1; then echo "$(date +%T) ERROR stop" >> $S/purge.log; exit 1; fi
   more=$(echo "$r" | jq -r '.[0].has_more'); nxt=$(echo "$r" | jq -r '.[0].next_after')
   i=$((i+1)); [ "$more" = true ] && [ "$nxt" != null ] || break
   [ $i -gt 400 ] && { echo "guard stop" >> $S/purge.log; exit 1; }
   after="'$nxt'"
  done
 done
done
echo "$(date +%T) DONE" >> $S/purge.log
