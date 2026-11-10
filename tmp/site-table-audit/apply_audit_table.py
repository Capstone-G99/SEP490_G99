import json,re,shutil
from pathlib import Path
from local_db import query
source=Path('backend/PianoBeauty.Infrastructure/Persistence/InventoryAuditTaskSchema.cs').read_text(encoding='utf-8')
sql=source.split('public const string CreateSql = """',1)[1].split('""";',1)[0]
query(sql)
query("INSERT IGNORE INTO __EFMigrationsHistory (MigrationId,ProductVersion) VALUES ('20261107163059_AddInventoryAuditTasks','8.0.10');")
backup=Path('backups/database-reset-20261107-231539')
old=Path('backend/PianoBeauty.API/App_Data/inventory-audit.json')
shutil.copy2(old,backup/'inventory-audit-before-clear.json')
oldData=json.loads(old.read_text(encoding='utf-8-sig'))
temporary=old.with_suffix('.reset.tmp')
temporary.write_text(json.dumps({'tasks':[],'reports':[]}),encoding='utf-8')
temporary.replace(old)
print(json.dumps({'table':'inventory_audit_tasks','rows':int(query('SELECT COUNT(*) FROM inventory_audit_tasks;')),'users':int(query('SELECT COUNT(*) FROM Users;')),'archivedTasks':len(oldData.get('tasks',[])),'archivedReports':len(oldData.get('reports',[]))}))
