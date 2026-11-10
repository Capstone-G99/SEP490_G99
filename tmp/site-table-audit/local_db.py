import json,os,subprocess
from pathlib import Path
c=json.loads(Path('backend/PianoBeauty.API/appsettings.json').read_text(encoding='utf-8-sig'))
p={x.split('=',1)[0].strip().lower():x.split('=',1)[1].strip() for x in c['ConnectionStrings']['DefaultConnection'].split(';') if '=' in x}
assert p['server'].lower() in ('localhost','127.0.0.1') and p['database']=='pianobeautydb'
env=dict(os.environ,MYSQL_PWD=p.get('pwd',p.get('password','')))
base=[r'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe','--host='+p['server'],'--port='+p.get('port','3306'),'--user='+p.get('uid',''),'--database='+p['database'],'--batch','--skip-column-names','--default-character-set=utf8mb4']
def query(sql):
 r=subprocess.run(base,input=sql,text=True,capture_output=True,encoding='utf-8',env=env)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
