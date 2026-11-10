import json,urllib.request,urllib.error,sys
from pathlib import Path
accounts=json.load(sys.stdin)
paths=['purchase-proposals','batches','receiving/records','receiving/discrepancies','receiving/placement-tasks','instruments','business-inventory/instrument-groups','accounting/sources','accounting/entries','accounting/payroll','accounting/employees','accounting/orders','accounting/reports?from=2026-11-01T00:00:00Z&to=2026-12-01T00:00:00Z','inspections','inspection-items','business-inventory/stocktakes','inventory/adjustments','order-handovers','outbound-orders','repair-orders','inventory-audit-tasks','reports/inventory-summary?from=2026-11-01&to=2026-12-01']
def request(path,token=None,payload=None):
 headers={'Content-Type':'application/json'}
 if token:headers['Authorization']='Bearer '+token
 req=urllib.request.Request('http://localhost:5000/api/v1/'+path,data=json.dumps(payload).encode() if payload else None,headers=headers)
 try:
  with urllib.request.urlopen(req,timeout=15) as r:return r.status,json.load(r)
 except urllib.error.HTTPError as e:
  try:data=json.loads(e.read())
  except Exception:data={}
  return e.code,data
results=[]
for account in accounts:
 code,data=request('auth/login',payload={'email':account['email'],'password':account['password']})
 if code!=200:results.append({'role':account['role'],'loginStatus':code});continue
 token=data['accessToken'];entry={'role':account['role'],'actualRole':data.get('user',{}).get('roleCode',data.get('user',{}).get('role')),'loginStatus':code,'endpoints':{}}
 for path in paths:
  status,body=request(path,token)
  shape={'status':status}
  if status==200:
   if isinstance(body,list):shape['rows']=len(body)
   elif isinstance(body,dict):shape['keys']=list(body);shape['counts']={k:len(v) for k,v in body.items() if isinstance(v,list)}
  entry['endpoints'][path]=shape
 results.append(entry)
 print(account['role']+': '+str({s:sum(v['status']==s for v in entry['endpoints'].values()) for s in sorted({v['status'] for v in entry['endpoints'].values()})}),flush=True)
folder=Path('docs/audits/2026-11-07-local-site');folder.mkdir(parents=True,exist_ok=True)
(folder/'role-api-checks.json').write_text(json.dumps(results,indent=2,ensure_ascii=False),encoding='utf-8')
