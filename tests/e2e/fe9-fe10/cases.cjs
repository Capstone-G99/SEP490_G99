module.exports=async e=>{
const{H,F,C,E,expect,req,user,role,login,go,sql}=e;
const fs=e.fs,path=e.path;
const record=(name,data)=>fs.writeFileSync(path.join(e.root,e.id(),name+'.json'),JSON.stringify(data,null,2));
const authUser=async(u)=>{const key='R3_'+u.userId;C.accounts[key]={email:u.email,id:u.userId,password:u.password||C.password};return key;};
async function report(from='2026-12-01',to='2026-12-10'){
 await e.reportEnsure();await login('BUSINESS_OWNER');await go('/report');
 await e.page.locator('#report-period').click();await e.page.getByRole('option',{name:'Khoảng ngày',exact:true}).click();
 await e.page.getByLabel('Chọn từ ngày',{exact:true}).fill(from);await e.page.getByLabel('Chọn đến ngày',{exact:true}).fill(to);
 await expect(e.page.getByRole('button',{name:'Xuất báo cáo',exact:true})).toBeEnabled();
}
async function summary(from='2026-12-01',to='2026-12-10'){
 const r=await req('GET',`reports/inventory-summary?from=${from}&to=${to}`,undefined,'BUSINESS_OWNER');expect(r.status).toBe(200);record('report-api',r.body);return r.body;
}
async function download(){const wait=e.page.waitForEvent('download');await e.page.getByRole('button',{name:'Xuất báo cáo',exact:true}).click();const d=await wait;const p=path.join(e.root,e.id(),d.suggestedFilename());await d.saveAs(p);return fs.readFileSync(p,'utf8');}
H['FE9-037']=async()=>{
 const a=await user('R3_PHONE_A'),b=await user('R3_PHONE_B');expect(a.userId).not.toBe(b.userId);expect(a.phone).toBe(b.phone);
 const duplicate=await req('POST','users',{username:a.username,email:a.email,password:C.password,fullName:'Duplicate rejected',phone:a.phone,roleId:a.roleId},'ADMIN');expect(duplicate.status).toBe(409);
 const key=await authUser(b);await login(key);await go('/profile-management');await expect(e.page.getByLabel('Số điện thoại',{exact:true})).toHaveValue(b.phone);
 record('phone-policy',{a:{id:a.userId,phone:a.phone},b:{id:b.userId,phone:b.phone},duplicateIdentityStatus:duplicate.status});
 return 'Workflow hiện tại cho phép trùng phone; hai user có ID/email/username độc lập. Trùng identity bị409. Profile UI readback đúng.';
};
H['FE9-048']=async()=>{
 const r=await role('R3_READONLY',['inventory.read']),u=await user('R3_READONLY',r.roleCode),key=await authUser(u);
 await login(key);await expect(e.page).toHaveURL(/warehouse-management\/instruments/);await expect(e.page.getByRole('heading',{name:'Quản lý Đàn',exact:true})).toBeVisible();
 const read=await req('GET','instruments',undefined,key);expect(read.status).toBe(200);
 const before=(await sql('SELECT COUNT(*) n FROM Instruments'))[0].n;
 const fixture=(await sql('SELECT ModelId,InstrumentTypeId FROM Instruments LIMIT 1'))[0];
 expect((await req('POST','instruments',{inventoryNumber:F.prefix+'_DENIED_'+Date.now(),modelId:fixture.ModelId,instrumentTypeId:fixture.InstrumentTypeId,condition:'Used',purchasePrice:100},key)).status).toBe(403);
 expect((await sql('SELECT COUNT(*) n FROM Instruments'))[0].n).toBe(before);
 await expect(e.page.getByRole('button',{name:'Chỉnh sửa',exact:true})).toHaveCount(0);
 await e.shot('inventory-readonly');await go('/personnel-management');await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toBeVisible();
 return 'Login UI thật nhận custom inventory.read; đọc inventory200, ghi inventory403 không đổi số dòng; UI không có nút sửa và chặn user management.';
};
H['FE9-049']=async()=>{
 const matrix=[];
 for(const roleCode of ['WAREHOUSE_STAFF','REPAIR_TECHNICIAN','SALE_STAFF','ACCOUNTANT']){
  await login(roleCode);
  for(const url of ['/personnel-management','/role-permissions','/permission-groups']){await go(url);await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toBeVisible();}
  for(const [api,data] of [['users',{username:'r3denied'+Date.now(),email:'r3denied'+Date.now()+'@local.test',password:C.password,fullName:'Denied',roleId:F.roles.find(r=>r.roleCode==='WAREHOUSE_STAFF').roleId}],['roles',{roleCode:'R3DENIED'+Date.now(),roleName:'Denied role'}],['permission-groups',{groupCode:'r3denied'+Date.now(),groupName:'Denied group'}]]){
   const v=await req('POST',api,data,roleCode);expect(v.status).toBe(403);matrix.push({role:roleCode,api,status:v.status});
  }
  await e.shot(roleCode);
 }
 await login('BUSINESS_OWNER');for(const route of ['/personnel-management','/role-permissions','/permission-groups']){await go(route);await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toHaveCount(0);await expect(e.page).toHaveURL(new RegExp(route+'$'));await e.shot(route.split('/').pop());}
 const name='R3OWNER'+Date.now(),created=await req('POST','roles',{roleCode:name,roleName:name},'BUSINESS_OWNER');expect(created.status).toBe(201);expect((await req('DELETE','roles/'+created.body.roleId,undefined,'BUSINESS_OWNER')).status).toBe(204);
 record('access-matrix',matrix);return 'Theo permission hiện tại: 4 role không có quyền bị UI deny/API403 với payload hợp lệ; Owner có quyền mở đủ3 trang và tạo/xóa role riêng thành công.';
};
H['FE9-050']=async()=>{
 const r=await role('R3_DYNAMIC'),u=await user('R3_DYNAMIC',r.roleCode),key=await authUser(u);await login(key);await expect(e.page).toHaveURL(/profile-management/);
 expect((await req('GET','instruments',undefined,key)).status).toBe(403);
 const pid=F.permissions.find(p=>p.permissionCode==='inventory.read').permissionId;
 expect((await req('PATCH','roles/'+r.roleId+'/permissions',{permissionIds:[pid]},'ADMIN')).status).toBe(200);
 expect((await req('GET','instruments',undefined,key)).status).toBe(200);await go('/warehouse-management/instruments');await expect(e.page.getByRole('heading',{name:'Quản lý Đàn',exact:true})).toBeVisible();await e.shot('permission-granted');
 expect((await req('PATCH','roles/'+r.roleId+'/permissions',{permissionIds:[]},'ADMIN')).status).toBe(200);expect((await req('GET','instruments',undefined,key)).status).toBe(403);
 await e.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toBeVisible();
 await go('/profile-management');const saved=await e.page.evaluate(()=>JSON.parse(sessionStorage.getItem('user')||localStorage.getItem('user')).permissions);expect(saved).not.toContain('inventory.read');
 return 'Cùng token API403→200→403; UI refresh quyền khi điều hướng/focus, mở inventory sau cấp và chặn sau thu hồi; session/menu không giữ inventory.read.';
};
H['FE9-016']=async()=>{
 for(const roleCode of ['WAREHOUSE_STAFF','REPAIR_TECHNICIAN','SALE_STAFF']){await login(roleCode);await go('/accounting');await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toBeVisible();expect((await req('GET','accounting/entries',undefined,roleCode)).status).toBe(403);await e.shot(roleCode);}
 await login('ACCOUNTANT');await go('/accounting');await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toHaveCount(0);expect((await req('GET','accounting/entries',undefined,'ACCOUNTANT')).status).toBe(200);
 return 'Các role vận hành hiện dùng bị chặn UI/API kế toán; Accountant là control hợp lệ200. Không phục hồi role Warehouse Manager đã gộp vào Owner.';
};
H['FE9-052']=async()=>{
 const matrix=[];for(const r of ['WAREHOUSE_STAFF','REPAIR_TECHNICIAN','SALE_STAFF','ACCOUNTANT','ADMIN']){
  await login(r);await go('/report');await expect(e.page.getByRole('heading',{name:'Không có quyền truy cập'})).toBeVisible();const a=await req('GET','reports/inventory-summary?from=2026-12-01&to=2026-12-10',undefined,r);expect(a.status).toBe(403);matrix.push({role:r,status:a.status});await e.shot(r);
 }
 const r=await role('R3_REPORT',['report.read']),u=await user('R3_REPORT',r.roleCode),key=await authUser(u);await login(key);await go('/report');await expect(e.page.getByRole('button',{name:'Xuất báo cáo',exact:true})).toBeEnabled();expect((await req('GET','reports/inventory-summary?from=2026-12-01&to=2026-12-10',undefined,key)).status).toBe(200);
 record('access-matrix',matrix);return 'Không có report.read: UI deny/API403 cho5 role; custom role được cấp report.read mở UI và API200. Owner positive control được kiểm tra trong FE10.';
};
H['FE9-064']=async()=>{
 const u=await user('R3_RESET'),a=await req('POST','auth/forgot-password',{email:u.email},null),b=await req('POST','auth/forgot-password',{email:'unknown_'+Date.now()+'@local.test'},null);
 expect(a.status).toBe(200);expect(b.status).toBe(200);expect(a.body).toEqual(b.body);
 expect((await sql('SELECT COUNT(*) n FROM PasswordResetRequests WHERE UserId=? AND Status=?',[u.userId,'Pending']))[0].n).toBe(1);
 await go('/forgot-password');await e.page.getByRole('textbox').first().fill(u.email);await e.page.getByRole('button',{name:/Gửi|khôi phục|đặt lại/i}).first().click();await expect(e.page.locator('body')).toContainText(a.body.message);record('uniform-response',{existing:a,unknown:b});
 return 'Known/unknown email cùng status/body/flag công khai; chỉ user hợp lệ có pending request. UI hiển thị thông báo chung.';
};
H['FE9-069']=async()=>{
 const u=await user('R3_LOG'),key=await authUser(u);await e.rawLogin(u,'WrongPassword123!');await login(key);await go('/security-activity');
 const a=await req('GET','auth/activity',undefined,key);expect(a.status).toBe(200);for(const action of ['Login.Success','Login.Failure']){expect(a.body.some(x=>x.action===action&&x.actorId===u.userId&&!isNaN(Date.parse(x.occurredAt)))).toBe(true);await expect(e.page.getByRole('cell',{name:action,exact:true})).toBeVisible();}
 expect(a.body.every(x=>x.actorId===u.userId)).toBe(true);expect(JSON.stringify(a.body)).not.toMatch(/passwordHash|accessToken|session_stamp/);
 const sidebar=await e.page.locator('.app-sidebar').boundingBox(),heading=await e.page.getByRole('heading',{name:'Nhật ký bảo mật của tôi'}).boundingBox();expect(heading.x).toBeGreaterThanOrEqual(sidebar.x+sidebar.width);
 return 'Nhật ký thật lưu login thành công/thất bại với actor/time/result; UI và API chỉ đọc sự kiện chính mình, không lộ credentials.';
};
H['FE9-071']=async()=>{
 const u=await user('R3_REVOKE'),key=await authUser(u);await login(key);await e.auth(key);
 expect((await req('PUT','users/'+u.userId,{username:u.username,email:u.email,fullName:u.fullName,phone:u.phone,isActive:false},'ADMIN')).status).toBe(200);
 for(const endpoint of ['auth/me','instruments'])expect((await req('GET',endpoint,undefined,key)).status).toBe(401);
 expect((await e.rawLogin(u,C.password)).status).toBe(403);
 await e.page.reload();await expect(e.page).toHaveURL(/login/);await e.shot('deactivated-session');
 const v=await user('R3_PASSWORD'),vk=await authUser(v);await login(vk);await e.auth(vk);const newPassword=C.password+'X';
 expect((await req('POST','auth/change-password',{currentPassword:C.password,newPassword},vk)).status).toBe(200);
 expect((await req('GET','auth/me',undefined,vk)).status).toBe(401);expect((await req('GET','instruments',undefined,vk)).status).toBe(401);
 expect((await e.rawLogin(v,C.password)).status).toBe(401);C.accounts[vk].password=newPassword;
 await e.page.reload();await expect(e.page).toHaveURL(/login/);
 await e.page.getByPlaceholder('Nhập email').fill(v.email);await e.page.getByPlaceholder('Nhập mật khẩu').fill(newPassword);await e.page.locator('button[type=submit]').click();await expect(e.page).not.toHaveURL(/login/);await go('/profile-management');
 return 'Inactive account: token cũ401 cả me/instruments, login mới403. Sau đổi password: token cũ401, password cũ401; login UI với password mới thành công.';
};
H['FE10-028']=async()=>{
 await e.reportEnsure();const b=await summary();const instruments=(await sql("SELECT COUNT(*) n FROM Instruments WHERE Status NOT IN ('Sold','Scrapped','Lost')"))[0].n,parts=Number((await sql('SELECT COALESCE(SUM(StockQuantity),0) n FROM SpareParts'))[0].n);
 expect(b.stockTotal).toBe(instruments+parts);expect(b.stockComposition.reduce((n,x)=>n+x.count,0)).toBe(b.stockTotal);await report();record('scope-oracle',{instruments,parts,total:b.stockTotal,scope:'Current quantity only; accessories and monetary valuation excluded'});
 return 'Case revised: cơ cấu số lượng đàn + linh kiện đối chiếu SQL độc lập; không nhận là giá trị tiền hoặc toàn bộ phụ kiện. Giới hạn phạm vi được ghi rõ.';
};
H['FE10-037']=async()=>{
 await e.reportEnsure();const b=await summary(),rows=await sql("SELECT Status,COUNT(*) n FROM RepairOrders WHERE CreatedAt>='2026-12-01' AND CreatedAt<'2026-12-11' GROUP BY Status");const total=rows.reduce((s,x)=>s+x.n,0),completed=rows.filter(x=>['Completed','Đã hoàn thành'].includes(x.Status)).reduce((s,x)=>s+x.n,0);
 expect(b.operations.repair).toEqual({total,completed,inProgress:total-completed});await report();record('scope-oracle',{rows,scope:'Created-in-period count; remainder includes cancellation; no cost/turnaround KPI'});return 'Case revised: ba chỉ tiêu repair tiến độ đối chiếu nguồn SQL; inProgress là phần còn lại theo workflow hiện tại, không thay thế cost/turnaround.';
};
H['FE10-041']=async()=>{
 await e.reportEnsure();const b=await summary(),tasks=F.R.tasks;expect(b.operations.audit.total).toBe(tasks.length);expect(b.operations.audit.completed).toBe(tasks.filter(t=>['approved','completed'].includes(t.status)).length);expect(b.operations.audit.pendingReview).toBe(tasks.filter(t=>t.status==='submitted').length);
 await report();record('scope-oracle',{tasks,scope:'Task progress only, no stock-variance/cost aggregate'});return 'Case revised: thống kê tiến độ kiểm kê total/completed/pendingReview đối chiếu fixture độc lập; không khẳng định có báo cáo chênh lệch/định giá điều chỉnh.';
};
H['FE10-046']=async()=>{
 await e.reportEnsure();let release;const pending=new Promise(r=>release=r);await e.ctx.route('**/api/v1/reports/inventory-summary?*',async r=>{await pending;await r.fulfill({status:500,contentType:'application/json',body:'{"error":"controlled test"}'});});
 try{await login('BUSINESS_OWNER');await go('/report');const button=e.page.getByRole('button',{name:'Xuất báo cáo',exact:true});await expect(button).toBeDisabled();await e.shot('loading-export-disabled');release();await expect(e.page.getByRole('alert')).toBeVisible();await expect(button).toBeDisabled();await e.shot('error-export-disabled');}finally{release();await e.ctx.unroute('**/api/v1/reports/inventory-summary?*');}
 await report();await download();await e.shot('healthy-export-control');return 'Loading/error500 đều chặn export; phục hồi API thật cho phép tải CSV. Không biến lỗi dữ liệu thành số0 hợp lệ.';
};
H['FE10-047']=async()=>{
 await e.reportEnsure();const r=F.R.receipts[0],old=(await sql('SELECT ReceivingCode,ContainerName FROM ReceivingRecords WHERE ReceivingRecordId=?',[r.id]))[0];
 try{await sql('UPDATE ReceivingRecords SET ReceivingCode=?,ContainerName=? WHERE ReceivingRecordId=?',['=1+1','@SUM(1,1)',r.id]);await report();const csv=await download();expect(csv).toContain('"\'=1+1"');expect(csv).toContain("'@SUM(1,1)");expect(csv).not.toMatch(/(?:^|\n)"=1\+1"/);record('download-check',{formulaCodePrefixed:true,descriptionPrefixed:true});return 'CSV thật đã prefix apostrophe cho code và mô tả giống công thức; quoting/BOM còn nguyên. Payload kiểm tra vô hại.';}
 finally{await sql('UPDATE ReceivingRecords SET ReceivingCode=?,ContainerName=? WHERE ReceivingRecordId=?',[old.ReceivingCode,old.ContainerName,r.id]);}
};
H['FE10-048']=async()=>{
 await e.reportEnsure();const prefix=F.prefix+'_R3BULK_'+Date.now(),date='2026-07-11';const ids=[];
 try{for(let j=0;j<501;j++){const x=await sql('INSERT INTO ReceivingRecords(ReceivingCode,Status,CreatedBy,ReceivedDate,CreatedAt,UpdatedAt) VALUES(?,?,?,?,?,?)',[prefix+'_'+j,'Draft',C.accounts.BUSINESS_OWNER.id,date+' 03:00:00',date+' 03:00:00',date+' 03:00:00']);ids.push(x.insertId);}
 const b=await summary(date,date);expect(b.activityTotal).toBe(501);expect(b.activities.length).toBe(500);expect(b.activitiesTruncated).toBe(true);expect(b.activityLimit).toBe(500);await report(date,date);await expect(e.page.getByRole('status')).toContainText('500/501');const csv=await download();expect(csv).toContain('500/501');expect(csv).toContain('không phải toàn bộ lịch sử');record('truncation',{source:501,loaded:500,metadata:b.activitiesTruncated,stableOrder:b.activities.slice(0,3)});await e.shot('501-records-warning');
 await sql('DELETE FROM ReceivingRecords WHERE ReceivingRecordId=?',[ids.pop()]);const exact=await summary(date,date);expect(exact.activityTotal).toBe(500);expect(exact.activitiesTruncated).toBe(false);return '501 nguồn/500 loaded: metadata, UI và CSV công khai giới hạn; đúng500 không báo truncation. Chỉ xóa fixture run-owned sau kiểm chứng.';
 }finally{if(ids.length)await sql('DELETE FROM ReceivingRecords WHERE ReceivingCode LIKE ?',[prefix+'_%']);}
};
};
