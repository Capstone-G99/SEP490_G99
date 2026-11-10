import json
from pathlib import Path
from local_db import query
rows=query("SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION;")
foreign=query("SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,COLUMN_NAME;")
tables=query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME;").splitlines()
counts={t:int(query('SELECT COUNT(*) FROM `'+t.replace('`','``')+'`;')) for t in tables}
folder=Path('docs/audits/2026-11-07-local-site');folder.mkdir(parents=True,exist_ok=True)
(folder/'database-schema.tsv').write_text('table\tcolumn\ttype\tnullable\tdefault\n'+rows+'\n',encoding='utf-8')
(folder/'database-foreign-keys.tsv').write_text('table\tcolumn\treferences_table\treferences_column\n'+foreign+'\n',encoding='utf-8')
(folder/'database-counts.json').write_text(json.dumps(counts,indent=2),encoding='utf-8')
print('Tables:',len(tables),'Users:',counts.get('users'),'Audit tasks:',counts.get('inventory_audit_tasks'))
print('Nonempty business tables:',{t:n for t,n in counts.items() if n and t not in ('users','roles','permissions','rolepermissions','__efmigrationshistory')})
