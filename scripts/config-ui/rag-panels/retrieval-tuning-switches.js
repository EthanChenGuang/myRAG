/*
 * Retrieval tuning switches (RAG Modes tab, #rag-tuning-switches), 04.2-UI-SPEC sections 6.2 and 12.2.
 * Shows the three combination notes, binds the pointer to the Identifier patterns panel and gives the box, and the Phase 4 box
 * above it (#rag-phase4-switches), their zh and it copy.
 * Reads the page inputs and never writes them; the page loader sets values without firing change, so the inputs are re-read on
 * DOMContentLoaded, on every RAG Modes tab click and on change. No request, no markup strings: createElement and textContent only.
 */

const RETRIEVAL_TUNING_COMMANDS = {
  relexDict: 'npm run rag:relex -- --tenant <key> --stale-dictionary',
  relex: 'npm run rag:relex -- --tenant <key>',
  tableRows: 'npm run rag:table-rows -- --tenant <key>',
  dupClusters: 'npm run rag:dup-clusters -- --tenant <key>',
  identifiers: 'npm run rag:identifiers -- --tenant <key>',
};

const RETRIEVAL_TUNING_CHECKBOXES = [
  'RAG_LEXICAL_DICTIONARY',
  'RAG_LEXICAL_STEM_IT',
  'RAG_VERSION_SCOPE',
  'RAG_EMBED_VERSION_SCOPE',
  'RAG_TABLE_LOOKUP',
  'RAG_DUP_CLUSTERS',
  'RAG_IDENTIFIER_INDEX',
  'RAG_IDENTIFIER_FILTER',
];

const RETRIEVAL_TUNING_SELECTS = ['RAG_PIPELINE', 'RAG_RESULT_DIVERSITY', 'RAG_ATTRIBUTE_FILTER'];

const RETRIEVAL_TUNING_NOTE_KEYS = ['note.needsV2', 'note.diversityNeedsClusters', 'note.filterNeedsIndex'];

const RETRIEVAL_TUNING_LABELS = {
  en: {
    'pointer.text': 'Patterns for your own identifier formats are under RAG administration, Identifier patterns.',
    'pointer.open': 'Open identifier patterns',
    'note.needsV2': 'These switches are read by the v2 pipeline only. Pipeline is set to legacy above, so they have no effect yet.',
    'note.diversityNeedsClusters':
      'Duplicate clusters are off, so no passages are grouped yet. `collapse` changes nothing; `mmr` still prefers passages that differ. Turn on Duplicate clusters and run its command.',
    'note.filterNeedsIndex':
      'The identifier index is off, so the filter cannot run and retrieval stays unfiltered. Turn on Identifier index and run its command.',
  },
  zh: {
    heading: '检索调优开关（关闭 = 当前行为）',
    intro:
      '其中一些开关会改变随文档一起存储的内容。这些开关各有一行以“已入库文档”开头的说明，并给出重建命令；加上 `--dry-run` 可先查看数量。命令中的 `<key>` 是租户键：单租户模式为 `s:default`，多租户模式为 `o:<组织 ID>`。',
    'RAG_LEXICAL_DICTIONARY.label': '把词典术语作为整体检索词',
    'RAG_LEXICAL_DICTIONARY.help': '工作区术语词典中的术语在关键词检索中作为一个整体匹配，即使它由多个词或多个字组成。',
    'RAG_LEXICAL_DICTIONARY.stored': '已入库文档：在运行 {relexDict} 之前，仍按原来的方式匹配。词典更改后请再次运行。',
    'RAG_LEXICAL_STEM_IT.label': '意大利语词干提取',
    'RAG_LEXICAL_STEM_IT.help': '在意大利语文本中，同一个词的单数和复数形式在关键词检索中可以互相匹配。其他语言不受影响。',
    'RAG_LEXICAL_STEM_IT.stored': '已入库文档：用 {relex} 重建其检索文本。',
    'RAG_VERSION_SCOPE.label': '版本范围过滤',
    'RAG_VERSION_SCOPE.help': '允许请求查询文档的早期版本：全部版本，或某一时段内的版本。未作此要求的请求只使用当前版本。',
    'RAG_EMBED_VERSION_SCOPE.label': '嵌入式聊天中的版本范围',
    'RAG_EMBED_VERSION_SCOPE.help':
      '允许嵌入式聊天组件也查询早期版本。仅在版本范围过滤开启时生效。开启后，该组件的访客可以读取工作区文档的早期版本。',
    'RAG_TABLE_LOOKUP.label': '表格行查找',
    'RAG_TABLE_LOOKUP.help': '找出单元格与问题中提到的值相匹配的表格行，连同表头一起加入检索结果。',
    'RAG_TABLE_LOOKUP.stored': '已入库文档：在运行 {tableRows} 之前，其表格没有可供查找的行。',
    'RAG_DUP_CLUSTERS.label': '重复内容分组',
    'RAG_DUP_CLUSTERS.help': '把同一工作区内在不同文档中完全相同或几乎相同的段落归为一组。每份文档仍保留自己的那一份。',
    'RAG_DUP_CLUSTERS.stored': '已入库文档：在运行 {dupClusters} 之前不会被分组。',
    'RAG_RESULT_DIVERSITY.label': '结果多样性',
    'RAG_RESULT_DIVERSITY.help':
      '`off` 保留所有结果。`collapse` 只保留每个重复分组中排名最高的段落，并在其引用下列出其他文档。`mmr` 在此基础上再优先选择彼此不同的段落。',
    'RAG_IDENTIFIER_INDEX.label': '标识符索引',
    'RAG_IDENTIFIER_INDEX.help': '把每个段落中找到的标识符以一种规范化形式存储，使同一标识符的不同写法可以互相匹配。',
    'RAG_IDENTIFIER_INDEX.stored': '已入库文档：在运行 {identifiers} 之前，索引中没有它们的标识符。',
    'RAG_IDENTIFIER_FILTER.label': '标识符过滤',
    'RAG_IDENTIFIER_FILTER.help':
      '当问题提到本工作区已有的标识符时，检索只限于包含它的段落，并排除与之形似的其他标识符的段落。需要先开启标识符索引。',
    'pointer.text': '自定义标识符格式的模式位于“RAG 管理 → 标识符模式”。',
    'pointer.open': '打开标识符模式',
    'note.needsV2': '这些开关只在 v2 流程中生效。上方的流程目前为 legacy，因此它们暂不起作用。',
    'note.diversityNeedsClusters':
      '重复内容分组处于关闭状态，因此还没有段落被分组。`collapse` 不会有任何变化；`mmr` 仍会优先选择彼此不同的段落。请开启“重复内容分组”并运行其命令。',
    'note.filterNeedsIndex': '标识符索引处于关闭状态，过滤无法运行，检索不会被过滤。请开启“标识符索引”并运行其命令。',
  },
  it: {
    heading: 'Opzioni di regolazione del recupero (disattivate = comportamento attuale)',
    intro:
      'Alcune di queste opzioni cambiano ciò che viene memorizzato con ogni documento. Ognuna di esse ha una riga che inizia con «Documenti archiviati» e indica il comando che li ricostruisce; aggiungi `--dry-run` per vedere prima il conteggio. Nei comandi, `<key>` è la chiave del tenant: `s:default` in modalità single-tenant, `o:<ID organizzazione>` in modalità multi-tenant.',
    'RAG_LEXICAL_DICTIONARY.label': 'Termini del dizionario come termini di ricerca unici',
    'RAG_LEXICAL_DICTIONARY.help':
      'Un termine del dizionario terminologico dello spazio di lavoro corrisponde come un unico termine nella ricerca per parole chiave, anche se è composto da più parole o caratteri.',
    'RAG_LEXICAL_DICTIONARY.stored':
      'Documenti archiviati: corrispondono come prima finché non esegui {relexDict}. Eseguilo di nuovo dopo ogni modifica del dizionario.',
    'RAG_LEXICAL_STEM_IT.label': 'Stemming italiano',
    'RAG_LEXICAL_STEM_IT.help':
      'Nel testo italiano, le forme singolari e plurali di una parola corrispondono tra loro nella ricerca per parole chiave. Le altre lingue non cambiano.',
    'RAG_LEXICAL_STEM_IT.stored': 'Documenti archiviati: ricostruisci il loro testo di ricerca con {relex}.',
    'RAG_VERSION_SCOPE.label': 'Filtro per versione',
    'RAG_VERSION_SCOPE.help':
      'Permette a una richiesta di chiedere le versioni precedenti di un documento: tutte, o quelle di un periodo. Una richiesta che non lo chiede riceve solo le versioni correnti.',
    'RAG_EMBED_VERSION_SCOPE.label': 'Filtro per versione nella chat incorporata',
    'RAG_EMBED_VERSION_SCOPE.help':
      'Permette anche al widget di chat incorporata di chiedere le versioni precedenti. Funziona solo mentre il filtro per versione è attivo. I visitatori del widget possono allora leggere le versioni precedenti dei documenti dello spazio di lavoro.',
    'RAG_TABLE_LOOKUP.label': 'Ricerca nelle righe di tabella',
    'RAG_TABLE_LOOKUP.help':
      'Trova le righe di tabella le cui celle corrispondono ai valori citati nella domanda e le aggiunge ai risultati, con l’intestazione.',
    'RAG_TABLE_LOOKUP.stored': 'Documenti archiviati: le loro tabelle non hanno righe da cercare finché non esegui {tableRows}.',
    'RAG_DUP_CLUSTERS.label': 'Gruppi di duplicati',
    'RAG_DUP_CLUSTERS.help':
      'Raggruppa i passaggi che si ripetono, uguali o quasi, in documenti diversi di uno stesso spazio di lavoro. Ogni documento conserva la propria copia.',
    'RAG_DUP_CLUSTERS.stored': 'Documenti archiviati: non vengono raggruppati finché non esegui {dupClusters}.',
    'RAG_RESULT_DIVERSITY.label': 'Varietà dei risultati',
    'RAG_RESULT_DIVERSITY.help':
      '`off` mantiene tutti i risultati. `collapse` mantiene il passaggio migliore di ogni gruppo di duplicati ed elenca gli altri documenti sotto la sua citazione. `mmr` fa lo stesso, poi preferisce passaggi diversi tra loro.',
    'RAG_IDENTIFIER_INDEX.label': 'Indice degli identificatori',
    'RAG_IDENTIFIER_INDEX.help':
      'Memorizza in un’unica forma normalizzata gli identificatori trovati in ogni passaggio, così le diverse grafie di uno stesso identificatore corrispondono tra loro.',
    'RAG_IDENTIFIER_INDEX.stored': 'Documenti archiviati: non hanno identificatori nell’indice finché non esegui {identifiers}.',
    'RAG_IDENTIFIER_FILTER.label': 'Filtro per identificatore',
    'RAG_IDENTIFIER_FILTER.help':
      'Quando una domanda cita un identificatore presente in questo spazio di lavoro, il recupero si limita ai passaggi che lo contengono ed esclude quelli relativi a un identificatore simile. Richiede l’indice degli identificatori.',
    'pointer.text': 'I modelli per i tuoi formati di identificatore sono in RAG administration, Modelli di identificatori.',
    'pointer.open': 'Apri modelli di identificatori',
    'note.needsV2':
      'Queste opzioni sono lette solo dalla pipeline v2. La pipeline qui sopra è impostata su legacy, quindi per ora non hanno effetto.',
    'note.diversityNeedsClusters':
      'I gruppi di duplicati sono disattivati, quindi nessun passaggio è ancora raggruppato. `collapse` non cambia nulla; `mmr` preferisce comunque passaggi diversi. Attiva Gruppi di duplicati ed esegui il suo comando.',
    'note.filterNeedsIndex':
      'L’indice degli identificatori è disattivato, quindi il filtro non può funzionare e il recupero resta non filtrato. Attiva Indice degli identificatori ed esegui il suo comando.',
  },
};

/*
 * The Phase 4 retrieval switch box (#rag-phase4-switches) above this one. `en` repeats the static markup (a test keeps the two
 * equal); only zh and it are applied. RAG_RERANK_LOCAL_IDF arrives with plan 04.4-24: its keys apply once its select is in the
 * markup and change nothing before.
 */
const RETRIEVAL_TUNING_PHASE4_LABELS = {
  en: {
    heading: 'Phase 4 retrieval switches (off = current behaviour)',
    'RAG_LEXICAL_SEARCH.label': 'Lexical search leg',
    'RAG_LEXICAL_SCORING.label': 'Lexical scoring',
    'RAG_LEXICAL_SCORING.help':
      '`ts_rank_cd` keeps the current keyword ranking. `bm25` ranks keyword matches by how rare each term is in this knowledge base and by text length. It needs `RAG_LEXICAL_SEARCH` on and statistics built with `npm run rag:lexstats`.',
    'RAG_LEXICAL_SCORING.needsLexical':
      'The lexical search leg is off, so `bm25` has no effect and retrieval runs as before. Turn on `RAG_LEXICAL_SEARCH` to use it.',
    'RAG_LEXICAL_BM25_K1.label': 'BM25 k1',
    'RAG_LEXICAL_BM25_K1.help': 'Term-frequency saturation, from 0.5 to 3. Used only with `bm25`.',
    'RAG_LEXICAL_BM25_B.label': 'BM25 b',
    'RAG_LEXICAL_BM25_B.help': 'Length normalisation, from 0 (none) to 1 (full). Used only with `bm25`.',
    'RAG_LEXICAL_DF_MODE.label': 'BM25 document frequency',
    'RAG_LEXICAL_DF_MODE.help':
      'Counts a duplicate cluster once in BM25 document frequency. Needs `bm25` scoring and duplicate clusters (`RAG_DUP_CLUSTERS`).',
    'RAG_LEXICAL_DF_MODE.needsDupClusters':
      'Duplicate clusters are off, so `cluster` has no effect and BM25 counts every chunk. Turn on `RAG_DUP_CLUSTERS` to use it.',
    'RAG_LEXICAL_DF_CUTOFF.label':
      'Common-term cutoff',
    'RAG_LEXICAL_DF_CUTOFF.help':
      'Leaves out of the keyword search the query words found in more than the share below of this knowledge base’s passages, read from the tenant’s lexical statistics (build them with `npm run rag:lexstats -- enable`). Quoted words, codes and identifiers are always kept; without ready statistics nothing changes. `off` is the current behaviour. Needs `RAG_PIPELINE=v2` and `RAG_LEXICAL_SEARCH`.',
    'RAG_LEXICAL_DF_CUTOFF_SHARE.label':
      'Common-term share',
    'RAG_LEXICAL_DF_CUTOFF_SHARE.help':
      'A query word found in more than this share of the passages is left out, from 0.01 to 0.90. Used only with the cutoff `on`.',
    'RAG_LEXICAL_DF_CUTOFF_KEEP.label':
      'Words always kept',
    'RAG_LEXICAL_DF_CUTOFF_KEEP.help':
      'The rarest words of a query stay even when they are common, from 1 to 64, so a query never loses every word. Used only with the cutoff `on`.',
    'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS.label':
      'Minimum passages',
    'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS.help':
      'Below this many passages in the knowledge base nothing is left out. Used only with the cutoff `on`.',
    'RAG_RERANK_LOCAL_STATS.label': 'Local reranker statistics',
    'RAG_RERANK_LOCAL_STATS.help':
      'Where the local BM25 reranker takes document frequency and length from. `pool` uses the rerank candidates. `tenant` uses the tenant’s lexical statistics (build them with `npm run rag:lexstats -- enable`); tenants without ready statistics keep pool statistics. Needs `RAG_PIPELINE=v2`.',
    'RAG_RERANK_LOCAL_IDF.label': 'Local reranker idf',
    'RAG_RERANK_LOCAL_IDF.help':
      'How the local BM25 reranker (`local_bm25`) weighs a query term by how common it is. `classic` is today’s formula: a term in more than half of the documents counts below zero, so when every match is that common the reranker leaves the order unchanged. `lucene` adds 1 inside the logarithm, so every shared term counts above zero; rerank scores change. Other rerankers ignore it. Needs `RAG_PIPELINE=v2`.',
    'RAG_RERANKER.label': 'Reranker',
    'RAG_RERANKER.help':
      'With `auto` and `COHERE_API_KEY` set, the query and candidate text are sent to [[Cohere]] for chat, embed and eval; without a key, reranking stays local.',
    'RAG_RERANK_TIER_CHAT.label': 'Chat rerank tier',
    'RAG_RERANK_TIER_VOICE.label': 'Voice rerank tier',
    'RAG_RERANK_VOYAGE_MODEL_BY_LANG.label': 'Voyage rerank model by language',
    'RAG_RERANK_VOYAGE_MODEL_BY_LANG.help': 'Per-language model override decided by eval, for example `zh=rerank-2.5`',
    'COHERE_API_KEY.label': 'Cohere API key',
    'COHERE_BASE_URL.label': 'Cohere base URL',
    'RAG_REFUSAL_FLOOR.label': 'Refusal floor',
    'RAG_REFUSAL_FLOOR.help': 'Fallback used when no calibrated refusal threshold applies to a request',
    'RAG_REFUSAL_THRESHOLD.label': 'Threshold refusal',
    'RAG_CONTEXT_EDGE_ORDER.label': 'Context edge order',
    'RAG_CONTEXT_COMPRESSION.label': 'Context compression',
    'RAG_PARENT_CHILD.label': 'Parent-child expansion',
    'RAG_LEXICAL_TRANSLATION.label': 'Lexical query translation',
    'RAG_TERMINOLOGY.label': 'Terminology query expansion',
    'RAG_TERMINOLOGY.help': 'Expands queries with the terminology dictionary (v2 only)',
    'RAG_TERMINOLOGY_DENSE.label': 'Terminology dense variant',
    'RAG_TERMINOLOGY_DENSE.help': 'Adds a dense query variant with canonical terms',
    'RAG_TERMINOLOGY_MINING.label': 'Terminology mining',
    'RAG_TERMINOLOGY_MINING.help': 'Records masked missed queries for term mining',
    'RAG_CONTEXT_TOKEN_BUDGET.label': 'Context token budget',
    'RAG_EXACT_SCAN_CUTOFF.label': 'Exact-scan row cutoff',
    'RAG_HNSW_ITERATIVE_SCAN.label': 'HNSW iterative scan',
    'RAG_RETRIEVAL_PARAMS_OVERRIDE.label': 'Retrieval params override (emergency)',
  },
  zh: {
    heading: '第 4 阶段检索开关（关闭 = 当前行为）',
    'RAG_LEXICAL_SEARCH.label': '关键词检索通道',
    'RAG_LEXICAL_SCORING.label': '关键词评分',
    'RAG_LEXICAL_SCORING.help':
      '`ts_rank_cd` 保持当前的关键词排序。`bm25` 按每个词在本知识库中的稀有程度和文本长度为关键词匹配排序。需要开启 `RAG_LEXICAL_SEARCH`，并用 `npm run rag:lexstats` 建立统计数据。',
    'RAG_LEXICAL_SCORING.needsLexical':
      '关键词检索通道处于关闭状态，因此 `bm25` 不起作用，检索与之前相同。请开启 `RAG_LEXICAL_SEARCH` 以使用它。',
    'RAG_LEXICAL_BM25_K1.label': 'BM25 k1',
    'RAG_LEXICAL_BM25_K1.help': '词频饱和度，范围 0.5 到 3。仅在使用 `bm25` 时生效。',
    'RAG_LEXICAL_BM25_B.label': 'BM25 b',
    'RAG_LEXICAL_BM25_B.help': '长度归一化，范围 0（不归一化）到 1（完全归一化）。仅在使用 `bm25` 时生效。',
    'RAG_LEXICAL_DF_MODE.label': 'BM25 文档频率',
    'RAG_LEXICAL_DF_MODE.help':
      '在 BM25 文档频率中，每个重复内容分组只计一次。需要 `bm25` 评分和重复内容分组（`RAG_DUP_CLUSTERS`）。',
    'RAG_LEXICAL_DF_MODE.needsDupClusters':
      '重复内容分组处于关闭状态，因此 `cluster` 不起作用，BM25 会计入每个分块。请开启 `RAG_DUP_CLUSTERS` 以使用它。',
    'RAG_LEXICAL_DF_CUTOFF.label':
      '常见词截断',
    'RAG_LEXICAL_DF_CUTOFF.help':
      '关键词检索时略去在本知识库中出现比例高于下方比例的查询词，比例读自该租户的关键词统计数据（用 `npm run rag:lexstats -- enable` 建立）。引号中的词、代码和标识符始终保留；统计数据未就绪时不做任何改变。`off` 为当前行为。需要 `RAG_PIPELINE=v2` 和 `RAG_LEXICAL_SEARCH`。',
    'RAG_LEXICAL_DF_CUTOFF_SHARE.label':
      '常见词比例',
    'RAG_LEXICAL_DF_CUTOFF_SHARE.help':
      '出现在超过此比例分块中的查询词会被略去，取值 0.01 到 0.90。仅在截断为 `on` 时使用。',
    'RAG_LEXICAL_DF_CUTOFF_KEEP.label':
      '始终保留的词数',
    'RAG_LEXICAL_DF_CUTOFF_KEEP.help':
      '查询中最少见的几个词即使常见也会保留，取值 1 到 64，因此查询不会失去所有词。仅在截断为 `on` 时使用。',
    'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS.label':
      '最少分块数',
    'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS.help':
      '知识库中的分块少于此数时不略去任何词。仅在截断为 `on` 时使用。',
    'RAG_RERANK_LOCAL_STATS.label': '本地重排序统计',
    'RAG_RERANK_LOCAL_STATS.help':
      '本地 BM25 重排序从哪里获取文档频率和长度。`pool` 使用重排序候选结果。`tenant` 使用该租户的关键词统计数据（用 `npm run rag:lexstats -- enable` 建立）；统计数据尚未就绪的租户继续使用候选结果统计。需要 `RAG_PIPELINE=v2`。',
    'RAG_RERANK_LOCAL_IDF.label': '本地重排序 idf',
    'RAG_RERANK_LOCAL_IDF.help':
      '本地 BM25 重排序（`local_bm25`）如何按查询词的常见程度为其加权。`classic` 是当前公式：出现在超过一半文档中的词计为负值，因此当所有匹配词都这么常见时，重排序不改变顺序。`lucene` 在对数内加 1，使每个共有的词都计为正值；重排序分数会改变。其他重排序方式会忽略此项。需要 `RAG_PIPELINE=v2`。',
    'RAG_RERANKER.label': '重排序',
    'RAG_RERANKER.help':
      '选择 `auto` 并设置 `COHERE_API_KEY` 时，聊天、嵌入式聊天和评估的查询及候选文本会发送给 [[Cohere]]；没有密钥时，重排序在本地进行。',
    'RAG_RERANK_TIER_CHAT.label': '聊天重排序档位',
    'RAG_RERANK_TIER_VOICE.label': '语音重排序档位',
    'RAG_RERANK_VOYAGE_MODEL_BY_LANG.label': '按语言指定 Voyage 重排序模型',
    'RAG_RERANK_VOYAGE_MODEL_BY_LANG.help': '由评估决定的按语言模型覆盖，例如 `zh=rerank-2.5`',
    'COHERE_API_KEY.label': 'Cohere API 密钥',
    'COHERE_BASE_URL.label': 'Cohere 基础 URL',
    'RAG_REFUSAL_FLOOR.label': '拒答下限',
    'RAG_REFUSAL_FLOOR.help': '当请求没有适用的已校准拒答阈值时使用的后备规则',
    'RAG_REFUSAL_THRESHOLD.label': '按阈值拒答',
    'RAG_CONTEXT_EDGE_ORDER.label': '上下文首尾排序',
    'RAG_CONTEXT_COMPRESSION.label': '上下文压缩',
    'RAG_PARENT_CHILD.label': '父子分块扩展',
    'RAG_LEXICAL_TRANSLATION.label': '关键词查询翻译',
    'RAG_TERMINOLOGY.label': '术语查询扩展',
    'RAG_TERMINOLOGY.help': '用术语词典扩展查询（仅 v2）',
    'RAG_TERMINOLOGY_DENSE.label': '术语向量变体',
    'RAG_TERMINOLOGY_DENSE.help': '增加一个使用规范术语的向量查询变体',
    'RAG_TERMINOLOGY_MINING.label': '术语挖掘',
    'RAG_TERMINOLOGY_MINING.help': '记录经过脱敏的未命中查询，用于术语挖掘',
    'RAG_CONTEXT_TOKEN_BUDGET.label': '上下文 token 预算',
    'RAG_EXACT_SCAN_CUTOFF.label': '精确扫描行数上限',
    'RAG_HNSW_ITERATIVE_SCAN.label': 'HNSW 迭代扫描',
    'RAG_RETRIEVAL_PARAMS_OVERRIDE.label': '检索参数覆盖（紧急）',
  },
  it: {
    heading: 'Opzioni di recupero della fase 4 (disattivate = comportamento attuale)',
    'RAG_LEXICAL_SEARCH.label': 'Canale di ricerca per parole chiave',
    'RAG_LEXICAL_SCORING.label': 'Punteggio per parole chiave',
    'RAG_LEXICAL_SCORING.help':
      '`ts_rank_cd` mantiene l’attuale ordinamento per parole chiave. `bm25` ordina le corrispondenze per quanto ogni termine è raro in questa base di conoscenza e per lunghezza del testo. Richiede `RAG_LEXICAL_SEARCH` attivo e le statistiche create con `npm run rag:lexstats`.',
    'RAG_LEXICAL_SCORING.needsLexical':
      'Il canale di ricerca per parole chiave è disattivato, quindi `bm25` non ha effetto e il recupero funziona come prima. Attiva `RAG_LEXICAL_SEARCH` per usarlo.',
    'RAG_LEXICAL_BM25_K1.label': 'BM25 k1',
    'RAG_LEXICAL_BM25_K1.help': 'Saturazione della frequenza dei termini, da 0,5 a 3. Usato solo con `bm25`.',
    'RAG_LEXICAL_BM25_B.label': 'BM25 b',
    'RAG_LEXICAL_BM25_B.help': 'Normalizzazione per lunghezza, da 0 (nessuna) a 1 (completa). Usato solo con `bm25`.',
    'RAG_LEXICAL_DF_MODE.label': 'Frequenza nei documenti per BM25',
    'RAG_LEXICAL_DF_MODE.help':
      'Conta una sola volta ogni gruppo di duplicati nella frequenza nei documenti di BM25. Richiede il punteggio `bm25` e i gruppi di duplicati (`RAG_DUP_CLUSTERS`).',
    'RAG_LEXICAL_DF_MODE.needsDupClusters':
      'I gruppi di duplicati sono disattivati, quindi `cluster` non ha effetto e BM25 conta ogni frammento. Attiva `RAG_DUP_CLUSTERS` per usarlo.',
    'RAG_LEXICAL_DF_CUTOFF.label':
      'Esclusione dei termini comuni',
    'RAG_LEXICAL_DF_CUTOFF.help':
      'Esclude dalla ricerca per parole chiave le parole della domanda presenti in più della quota indicata sotto dei frammenti di questa base di conoscenza, lette dalle statistiche lessicali del tenant (creale con `npm run rag:lexstats -- enable`). Parole tra virgolette, codici e identificatori restano sempre; senza statistiche pronte non cambia nulla. `off` è il comportamento attuale. Richiede `RAG_PIPELINE=v2` e `RAG_LEXICAL_SEARCH`.',
    'RAG_LEXICAL_DF_CUTOFF_SHARE.label':
      'Quota dei termini comuni',
    'RAG_LEXICAL_DF_CUTOFF_SHARE.help':
      'Una parola della domanda presente in più di questa quota dei frammenti viene esclusa, da 0.01 a 0.90. Usato solo con l’esclusione `on`.',
    'RAG_LEXICAL_DF_CUTOFF_KEEP.label':
      'Parole sempre mantenute',
    'RAG_LEXICAL_DF_CUTOFF_KEEP.help':
      'Le parole più rare della domanda restano anche se comuni, da 1 a 64, così una domanda non perde mai tutte le parole. Usato solo con l’esclusione `on`.',
    'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS.label':
      'Frammenti minimi',
    'RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS.help':
      'Con meno frammenti di questo numero nella base di conoscenza non viene esclusa nessuna parola. Usato solo con l’esclusione `on`.',
    'RAG_RERANK_LOCAL_STATS.label': 'Statistiche del riordinamento locale',
    'RAG_RERANK_LOCAL_STATS.help':
      'Da dove il riordinamento BM25 locale prende frequenza nei documenti e lunghezza. `pool` usa i candidati da riordinare. `tenant` usa le statistiche lessicali del tenant (creale con `npm run rag:lexstats -- enable`); i tenant senza statistiche pronte continuano a usare quelle dei candidati. Richiede `RAG_PIPELINE=v2`.',
    'RAG_RERANK_LOCAL_IDF.label': 'idf del riordinamento locale',
    'RAG_RERANK_LOCAL_IDF.help':
      'Come il riordinamento BM25 locale (`local_bm25`) pesa un termine della domanda in base a quanto è comune. `classic` è la formula attuale: un termine presente in più di metà dei documenti conta meno di zero, quindi quando ogni corrispondenza è così comune il riordinamento lascia invariato l’ordine. `lucene` aggiunge 1 dentro il logaritmo, così ogni termine condiviso conta più di zero; i punteggi di riordinamento cambiano. Gli altri riordinamenti lo ignorano. Richiede `RAG_PIPELINE=v2`.',
    'RAG_RERANKER.label': 'Riordinamento',
    'RAG_RERANKER.help':
      'Con `auto` e `COHERE_API_KEY` impostata, la domanda e il testo dei candidati vengono inviati a [[Cohere]] per chat, chat incorporata e valutazione; senza chiave, il riordinamento resta locale.',
    'RAG_RERANK_TIER_CHAT.label': 'Livello di riordinamento della chat',
    'RAG_RERANK_TIER_VOICE.label': 'Livello di riordinamento della voce',
    'RAG_RERANK_VOYAGE_MODEL_BY_LANG.label': 'Modello di riordinamento Voyage per lingua',
    'RAG_RERANK_VOYAGE_MODEL_BY_LANG.help':
      'Modello per lingua deciso dalla valutazione, per esempio `zh=rerank-2.5`',
    'COHERE_API_KEY.label': 'Chiave API Cohere',
    'COHERE_BASE_URL.label': 'URL di base Cohere',
    'RAG_REFUSAL_FLOOR.label': 'Soglia minima di rifiuto',
    'RAG_REFUSAL_FLOOR.help': 'Regola di riserva usata quando a una richiesta non si applica una soglia di rifiuto calibrata',
    'RAG_REFUSAL_THRESHOLD.label': 'Rifiuto per soglia',
    'RAG_CONTEXT_EDGE_ORDER.label': 'Ordine ai bordi del contesto',
    'RAG_CONTEXT_COMPRESSION.label': 'Compressione del contesto',
    'RAG_PARENT_CHILD.label': 'Espansione padre-figlio',
    'RAG_LEXICAL_TRANSLATION.label': 'Traduzione della domanda per parole chiave',
    'RAG_TERMINOLOGY.label': 'Espansione terminologica della domanda',
    'RAG_TERMINOLOGY.help': 'Espande le domande con il dizionario terminologico (solo v2)',
    'RAG_TERMINOLOGY_DENSE.label': 'Variante vettoriale terminologica',
    'RAG_TERMINOLOGY_DENSE.help': 'Aggiunge una variante vettoriale della domanda con i termini canonici',
    'RAG_TERMINOLOGY_MINING.label': 'Estrazione terminologica',
    'RAG_TERMINOLOGY_MINING.help': 'Registra le domande senza risultati, mascherate, per estrarre termini',
    'RAG_CONTEXT_TOKEN_BUDGET.label': 'Budget di token del contesto',
    'RAG_EXACT_SCAN_CUTOFF.label': 'Limite di righe per la scansione esatta',
    'RAG_HNSW_ITERATIVE_SCAN.label': 'Scansione iterativa HNSW',
    'RAG_RETRIEVAL_PARAMS_OVERRIDE.label': 'Sostituzione dei parametri di recupero (emergenza)',
  },
};

/** The text for a key in a locale; zh and it fall back to English, unknown keys to undefined. */
function retrievalTuningLabel(key, locale) {
  const table = RETRIEVAL_TUNING_LABELS[locale] || RETRIEVAL_TUNING_LABELS.en;
  if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
  return RETRIEVAL_TUNING_LABELS.en[key];
}

function retrievalTuningDetectLocale(nav) {
  const lang = nav && typeof nav.language === 'string' ? nav.language.slice(0, 2).toLowerCase() : 'en';
  return lang === 'zh' || lang === 'it' ? lang : 'en';
}

/**
 * The note keys to show, in on-screen order (UI-SPEC 6.2). Pure: `values` maps env names to the checkbox state (boolean) or the
 * select value (string). An empty or missing RAG_PIPELINE counts as legacy, as an unset variable serves legacy.
 */
function retrievalTuningWarnings(values) {
  const v = values || {};
  const on = (id) => v[id] === true || v[id] === 'true';
  const choice = (id) => (typeof v[id] === 'string' && v[id] !== '' ? v[id] : 'off');
  const pipeline = typeof v.RAG_PIPELINE === 'string' && v.RAG_PIPELINE !== '' ? v.RAG_PIPELINE : 'legacy';
  const diversity = choice('RAG_RESULT_DIVERSITY');
  const anyOn =
    RETRIEVAL_TUNING_CHECKBOXES.some(on) || diversity !== 'off' || choice('RAG_ATTRIBUTE_FILTER') !== 'off';
  const keys = [];
  if (pipeline === 'legacy' && anyOn) keys.push('note.needsV2');
  if ((diversity === 'collapse' || diversity === 'mmr') && !on('RAG_DUP_CLUSTERS')) keys.push('note.diversityNeedsClusters');
  if (on('RAG_IDENTIFIER_FILTER') && !on('RAG_IDENTIFIER_INDEX')) keys.push('note.filterNeedsIndex');
  return keys;
}

/** The current page values of the inputs the notes depend on; never writes them. */
function retrievalTuningReadValues(doc) {
  const values = {};
  for (const id of RETRIEVAL_TUNING_CHECKBOXES) {
    const el = doc.getElementById(id);
    values[id] = Boolean(el && el.checked);
  }
  for (const id of RETRIEVAL_TUNING_SELECTS) {
    const el = doc.getElementById(id);
    values[id] = el && typeof el.value === 'string' ? el.value : '';
  }
  return values;
}

function retrievalTuningCode(doc, text, command) {
  const code = doc.createElement('code');
  code.className = command ? 'font-mono text-xs break-words' : 'font-mono text-xs';
  code.setAttribute('translate', 'no');
  code.textContent = text;
  return code;
}

/**
 * Replaces an element's children with the text, setting `{command}` placeholders and backtick words as code elements and
 * `[[name]]` brand names as translate="no" spans.
 */
function retrievalTuningFill(doc, el, text) {
  const nodes = [];
  const re = /\{([A-Za-z]+)\}|`([^`]+)`|\[\[([^\]]+)\]\]/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) nodes.push(doc.createTextNode(text.slice(last, m.index)));
    if (m[1] !== undefined) {
      const command = RETRIEVAL_TUNING_COMMANDS[m[1]];
      nodes.push(command ? retrievalTuningCode(doc, command, true) : doc.createTextNode(m[0]));
    } else if (m[2] !== undefined) {
      nodes.push(retrievalTuningCode(doc, m[2], false));
    } else {
      const brand = doc.createElement('span');
      brand.setAttribute('translate', 'no');
      brand.textContent = m[3];
      nodes.push(brand);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(doc.createTextNode(text.slice(last)));
  el.replaceChildren(...nodes);
}

/** zh and it for the box's data-rag-i18n keys; keys without a translation (other phases) keep English and say so with lang. */
function retrievalTuningLocalize(doc, box, locale, labels) {
  if (locale === 'en' || box.getAttribute('data-retrieval-tuning-locale') === locale) return;
  box.setAttribute('data-retrieval-tuning-locale', locale);
  box.setAttribute('lang', locale === 'zh' ? 'zh-Hans' : locale);
  const table = (labels || RETRIEVAL_TUNING_LABELS)[locale] || {};
  for (const node of Array.from(box.querySelectorAll('[data-rag-i18n]'))) {
    const key = node.getAttribute('data-rag-i18n');
    if (Object.prototype.hasOwnProperty.call(table, key)) retrievalTuningFill(doc, node, table[key]);
    else node.setAttribute('lang', 'en');
  }
}

function retrievalTuningRefresh(doc) {
  const keys = retrievalTuningWarnings(retrievalTuningReadValues(doc));
  for (const key of RETRIEVAL_TUNING_NOTE_KEYS) {
    const note = doc.querySelector('[data-rag-tuning-note="' + key + '"]');
    if (note) note.hidden = !keys.includes(key);
  }
}

/** Selects the RAG administration tab, scrolls the Identifier patterns panel into view and focuses its heading. No request. */
function retrievalTuningOpenIdentifierPatterns(doc, win) {
  const link = doc.querySelector('.menu-item[data-tab="rag-administration"]');
  if (link) link.click();
  const section = doc.getElementById('rag-administration-identifiers');
  if (!section) return;
  const reduce = Boolean(win && typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (typeof section.scrollIntoView === 'function') section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  const heading = section.querySelector('[data-identifier-patterns-title]');
  if (heading) heading.focus({ preventScroll: true });
}

function retrievalTuningBindOnce(el, type, fn) {
  if (!el || el.getAttribute('data-retrieval-tuning-bound')) return;
  el.setAttribute('data-retrieval-tuning-bound', '1');
  el.addEventListener(type, fn);
}

function bindRetrievalTuningSwitches(doc, win) {
  const locale = retrievalTuningDetectLocale(win && win.navigator);
  const phase4 = doc.getElementById('rag-phase4-switches');
  if (phase4) retrievalTuningLocalize(doc, phase4, locale, RETRIEVAL_TUNING_PHASE4_LABELS);
  const box = doc.getElementById('rag-tuning-switches');
  if (!box) return;
  for (const key of [...RETRIEVAL_TUNING_NOTE_KEYS, 'pointer.text']) {
    const selector = key === 'pointer.text' ? '[data-identifier-patterns-pointer-text]' : '[data-rag-tuning-note="' + key + '"] [data-rag-tuning-note-text]';
    const el = doc.querySelector(selector);
    if (el) retrievalTuningFill(doc, el, retrievalTuningLabel(key, locale));
  }
  retrievalTuningLocalize(doc, box, locale);
  const refresh = () => retrievalTuningRefresh(doc);
  for (const id of [...RETRIEVAL_TUNING_CHECKBOXES, ...RETRIEVAL_TUNING_SELECTS]) retrievalTuningBindOnce(doc.getElementById(id), 'change', refresh);
  doc.querySelectorAll('[data-tab="rag-modes"]').forEach((tab) => retrievalTuningBindOnce(tab, 'click', refresh));
  const pointer = doc.querySelector('[data-identifier-patterns-pointer]');
  if (pointer) {
    pointer.textContent = retrievalTuningLabel('pointer.open', locale);
    retrievalTuningBindOnce(pointer, 'click', () => retrievalTuningOpenIdentifierPatterns(doc, win));
  }
  refresh();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.bindRetrievalTuningSwitches = bindRetrievalTuningSwitches;
  window.retrievalTuningWarnings = retrievalTuningWarnings;
  document.addEventListener('DOMContentLoaded', () => bindRetrievalTuningSwitches(document, window));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    RETRIEVAL_TUNING_COMMANDS,
    RETRIEVAL_TUNING_LABELS,
    RETRIEVAL_TUNING_PHASE4_LABELS,
    retrievalTuningLabel,
    retrievalTuningWarnings,
    retrievalTuningReadValues,
    bindRetrievalTuningSwitches,
  };
}
