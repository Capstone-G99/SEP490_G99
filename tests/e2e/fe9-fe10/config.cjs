const fs=require('fs'),path=require('path');
exports.config=()=>{
 const secrets=JSON.parse(fs.readFileSync(path.join(process.env.APPDATA,'Microsoft/UserSecrets/ed0b16b5-498b-424f-baf7-655f0c17512e/secrets.json'),'utf8').replace(/^\uFEFF/,''));
 const raw=process.env.FE910_CONNECTION || secrets['ConnectionStrings:DefaultConnection'];
 const c=Object.fromEntries(raw.split(';').filter(Boolean).map(x=>{const i=x.indexOf('=');return[x.slice(0,i).toLowerCase(),x.slice(i+1)]}));
 return {conn:{host:c.server,port:Number(c.port||3306),user:c.uid||c['user id'],password:c.pwd||c.password,dateStrings:true}};
};
