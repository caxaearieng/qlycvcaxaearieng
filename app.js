import { auth, db, cfg, A, D, ADMIN_EMAIL, toEmail, createAccount } from "./firebase.js";

const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=d=>d?d.split("-").reverse().join("/"):"";
const uid=()=>Math.random().toString(36).slice(2,9);
const ST=["Chưa thực hiện","Đang thực hiện","Chờ xác nhận kết quả","Đã hoàn thành"];
const CN={xanh:"Xanh",vang:"Vàng",do:"Đỏ"};
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"});
const plus=n=>new Date(Date.parse(today())+n*864e5).toISOString().slice(0,10);
const dayDiff=d=>Math.round((Date.parse(d)-Date.parse(today()))/864e5);

const FBMSG={"auth/unauthorized-domain":"Tên miền này chưa được thêm vào Firebase (Authentication, Settings, Authorized domains). Mở trang setup.html để kiểm tra.","auth/operation-not-allowed":"Firebase chưa bật đăng nhập Email/Password. Vào Firebase Console, chọn Authentication, Sign-in method, bấm Email/Password, bật công tắc Enable ở dòng đầu (không phải Email link), rồi bấm Save. Sau đó bấm Lưu lại ở đây.","auth/email-already-in-use":"Tên đăng nhập này đã từng được cấp tài khoản. Nếu cán bộ đã bị xóa trước đó, hãy nhập tên đăng nhập khác (ví dụ thêm chữ a ở cuối).","auth/weak-password":"Mật khẩu quá yếu, cần tối thiểu 6 ký tự.","auth/network-request-failed":"Mất kết nối mạng, hãy thử lại.","auth/too-many-requests":"Thử quá nhiều lần, hãy đợi một lúc rồi thử lại.","auth/popup-closed-by-user":"Bạn đã đóng cửa sổ đăng nhập.","auth/popup-blocked":"Trình duyệt đã chặn cửa sổ đăng nhập, hãy cho phép cửa sổ bật lên.","permission-denied":"Không đủ quyền, hoặc chưa dán quy tắc bảo mật firestore.rules.","unavailable":"Không kết nối được máy chủ Firebase."};
const viMsg=e=>{const c=e?.code||"",k=Object.keys(FBMSG).find(x=>c===x);return k?FBMSG[k]:(e?.message||String(e))};
/* ---- dữ liệu: Cloud Firestore ---- */
const S={me:null,view:"home",filter:{},users:[],groups:[],tasks:[],ev:[],logs:[],priv:{},unsub:[]};
const COL={users:"users",groups:"taskGroups",tasks:"tasks",ev:"evidences",logs:"auditLogs"};
const save=()=>render();
let rT;const soft=()=>{clearTimeout(rT);rT=setTimeout(()=>{const f=document.activeElement;if(f&&$("#main").contains(f)&&/INPUT|SELECT|TEXTAREA/.test(f.tagName)){list();return}render()},120)};  // gộp nhiều thay đổi dữ liệu, không vẽ lại khi người dùng đang gõ
const log=(action,target,details)=>D.addDoc(D.collection(db,"auditLogs"),{timestamp:D.serverTimestamp(),actorUsername:S.me?.username||"",action,targetId:target||"",details:details||""});
const upsert=(k,o)=>{const d={...o};if(k==="tasks")d.updatedAt=D.serverTimestamp();return D.setDoc(D.doc(db,COL[k],o.id),d,{merge:true})};
const del=(k,id)=>D.deleteDoc(D.doc(db,COL[k],id));
const full=u=>({...u,...(S.priv[u.id]||{})});
const NEEDSRV="Chức năng này cần bật máy chủ quản trị (làm một lần, xem mục Nâng cao trong HUONG_DAN.md). Cách thay thế: dùng Khóa tài khoản, hoặc cán bộ tự đổi mật khẩu bằng nút Đổi MK sau khi đăng nhập.";
const needSrv=()=>{const x=new Error(NEEDSRV);x.needServer=true;return x};
const adminApi=async body=>{let r;try{r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(await auth.currentUser.getIdToken())},body:JSON.stringify(body)})}catch(e){throw needSrv()}
  if(!r.ok){const m=(await r.json().catch(()=>({}))).error||"";if(r.status===404||/FIREBASE_SERVICE_ACCOUNT/.test(m))throw needSrv();throw new Error(m||"Lỗi máy chủ")}};
const SEED=[["Trưởng Công an xã","Chỉ đạo chung",1],["Phó Trưởng CAX","Cảnh sát khu vực, tiếp công dân, thủ tục hành chính, Cảnh sát trật tự",2],["Phó Trưởng CAX","Tham mưu tổng hợp",2],["Phó Trưởng CAX","Trinh sát an ninh",2],["Phó Trưởng CAX","Phòng chống tội phạm",2],...Array(6).fill(["Cán bộ","Tham mưu tổng hợp",3]),...Array(3).fill(["Cán bộ","Trinh sát an ninh",3]),...Array(2).fill(["Cán bộ","Phòng chống tội phạm",3])];

/* ---- quy tắc màu và bộ lọc duy nhất ---- */
const color=t=>{if(t.trangThai==="Đã hoàn thành")return"xanh";const d=dayDiff(t.thoiHan);return d>=1&&d<=3?"vang":"do"};
const isLead=()=>S.me.admin||S.me.roleLevel<=2;
const canSee=t=>isLead()||t.canBoChuTriUid===S.me.id||(t.canBoPhoiHopUids||[]).includes(S.me.id);
const getTasks=(f={})=>S.tasks.filter(t=>{
  if(!canSee(t))return false;
  if(f.color&&color(t)!==f.color)return false;
  if(f.status&&t.trangThai!==f.status)return false;
  if(f.nhomId&&t.nhomId!==f.nhomId)return false;if(f.chuTri&&t.canBoChuTriUid!==f.chuTri)return false;if(f.from&&t.ngayGiao<f.from)return false;if(f.to&&t.ngayGiao>f.to)return false;
  if(f.q&&![t.maCV,t.tenNhiemVu,t.tenNhom].join(" ").toLowerCase().includes(f.q.toLowerCase()))return false;
  return true});
const uname=id=>S.users.find(u=>u.id===id)?.hoTen||"";
const toast=m=>{const e=document.createElement("div");e.className="toast";e.textContent=m;if(typeof e.showPopover==="function")e.popover="manual";document.body.append(e);if(e.popover)try{e.showPopover()}catch(x){}setTimeout(()=>e.remove(),3500)};

const readFile=async f=>{if(!f)return null;if(f.size>8*1024*1024)throw new Error("Tệp quá lớn, tối đa 8 MB");return f};
const toB64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]);r.onerror=()=>no(new Error("Không đọc được tệp"));r.readAsDataURL(f)});
// Tải tệp lên Google Drive qua Google Apps Script (xem Code.gs); không đặt Content-Type để tránh bước kiểm tra CORS trước
async function driveUpload(f,taskId){const data=await toB64(f);let r;try{r=await fetch(cfg.driveUrl,{method:"POST",body:JSON.stringify({token:await auth.currentUser.getIdToken(),taskId,fileName:f.name,mimeType:f.type||"application/octet-stream",data})})}catch(e){throw new Error("Không kết nối được máy chủ Google Drive, hãy kiểm tra đường dẫn Apps Script")}
  const j=await r.json().catch(()=>({}));if(!j.ok)throw new Error(j.error||"Tải tệp lên Drive thất bại");return j}
const fullW=f=>(["textarea","multi","file","url"].includes(f.t)||f.k==="tenNhiemVu")?' class="full"':"";
function form(title,fields,v,onSave){
  const d=$("#dlg");
  const opt=(a,val,m)=>a.map(([x,y])=>`<option value="${esc(x)}" ${(m?(val||[]).includes(x):x==val)?"selected":""}>${esc(y)}</option>`).join("");
  d.innerHTML=`<form novalidate><h3>${title}</h3><div class="fgrid">${fields.map(f=>{const val=v[f.k]??f.d??"";let i;
    if(f.t==="textarea")i=`<textarea name="${f.k}" rows="2">${esc(val)}</textarea>`;
    else if(f.t==="select")i=`<select name="${f.k}">${opt([["","—"],...f.o],val)}</select>`;
    else if(f.t==="multi")i=`<select name="${f.k}" multiple size="4">${opt(f.o,val,1)}</select>`;
    else if(f.t==="file")i=`<input name="${f.k}" type="file" accept=".doc,.docx,.pdf,.jpg,.jpeg,.png,.gif,.webp,.xls,.xlsx,.ppt,.pptx,.txt" ${f.r?"required":""}>`;
    else i=`<input name="${f.k}" type="${f.t||"text"}" value="${esc(val)}" ${f.r?"required":""} ${f.ph?`placeholder="${f.ph}"`:""}>`;
    return`<label${fullW(f)}>${f.l}${i}</label>`}).join("")}</div><div class="fbar"><p id="ferr" role="alert" style="color:var(--do);font-weight:500;margin:0 0 8px"></p><div class="row"><button type="button" data-a="x">Hủy</button><button class="pri">Lưu</button></div></div></form>`;
  d.querySelector("form").onsubmit=async e=>{e.preventDefault();const o={},fe=$("#ferr"),btn=e.target.querySelector("button.pri");fe.textContent="";
    for(const f of fields){const el=e.target.elements[f.k],empty=f.t==="file"?!(el.files&&el.files.length):f.t==="multi"?false:!String(el.value).trim();
      if(f.r&&empty){fe.textContent="Vui lòng nhập: "+f.l;el.focus();return}}
    const lab=btn.textContent;btn.disabled=true;btn.textContent="Đang lưu...";
    try{for(const f of fields){const el=e.target.elements[f.k];o[f.k]=f.t==="file"?await readFile(el.files[0]):f.t==="multi"?[...el.selectedOptions].map(x=>x.value):f.t==="number"?Number(el.value):el.value.trim()}
      await onSave(o);d.close()}
    catch(err){fe.textContent=viMsg(err);fe.scrollIntoView({block:"nearest"})}
    finally{btn.disabled=false;btn.textContent=lab}};
  d.showModal();
}

function forcePw(){const d=$("#dlg");
  d.innerHTML=`<form novalidate><h3>Đổi mật khẩu lần đầu</h3><p style="margin:0 0 10px">Đây là lần đăng nhập đầu tiên bằng mật khẩu do Quản trị cấp. Hãy đặt mật khẩu mới của riêng bạn để tiếp tục sử dụng.</p><div class="fgrid"><label>Mật khẩu mới<input name="p1" type="password" autocomplete="new-password"></label><label>Nhập lại mật khẩu mới<input name="p2" type="password" autocomplete="new-password"></label></div><div class="fbar"><p id="ferr" role="alert" style="color:var(--do);font-weight:500;margin:0 0 8px"></p><div class="row"><button type="button" data-a="logout">Đăng xuất</button><button class="pri">Đổi mật khẩu</button></div></div></form>`;
  d.oncancel=e=>e.preventDefault();   // bắt buộc đổi, không đóng được bằng phím Esc
  d.querySelector("form").onsubmit=async e=>{e.preventDefault();const f=e.target.elements,fe=$("#ferr"),btn=e.target.querySelector("button.pri");fe.textContent="";
    if(f.p1.value.length<6){fe.textContent="Mật khẩu mới tối thiểu 6 ký tự";f.p1.focus();return}
    if(f.p1.value!==f.p2.value){fe.textContent="Hai lần nhập mật khẩu chưa giống nhau";f.p2.focus();return}
    btn.disabled=true;btn.textContent="Đang lưu...";
    try{await A.updatePassword(auth.currentUser,f.p1.value)}catch(err){fe.textContent=err.code==="auth/requires-recent-login"?"Phiên đăng nhập đã cũ, hãy đăng xuất rồi đăng nhập lại":viMsg(err);btn.disabled=false;btn.textContent="Đổi mật khẩu";return}
    let noted=true;try{await D.setDoc(D.doc(db,"users",S.me.id),{canDoiMatKhau:false},{merge:true})}catch(err){noted=false}
    S.me.canDoiMatKhau=false;d.oncancel=null;d.close();
    toast(noted?"Đã đổi mật khẩu":"Đã đổi mật khẩu. Quản trị cần cập nhật firestore.rules để hệ thống không hỏi lại ở lần sau");
    log("Đổi mật khẩu lần đầu",S.me.id,"").catch(()=>{})};
  d.showModal();$("#dlg [name=p1]").focus()}
/* ---- đăng nhập 2 luồng ---- */
const login=$("#login");login.addEventListener("cancel",e=>e.preventDefault());
const showLogin=(m="")=>{$("#msg").textContent=m;$("#lu").value="";$("#lp").value="";if(!login.open)login.showModal()};
A.onAuthStateChanged(auth,async u=>{
  S.unsub.forEach(f=>f());S.unsub=[];
  if(!u){const dd=$("#dlg");dd.oncancel=null;if(dd.open)dd.close();S.me=null;$("#out").hidden=true;$("#who").textContent="Chưa đăng nhập";render();return showLogin()}
  if(u.providerData.some(p=>p.providerId==="google.com")){
    if(u.email!==ADMIN_EMAIL){await A.signOut(auth);return showLogin("Tài khoản Google này không được phép truy cập hệ thống.")}
    S.me={id:u.uid,admin:true,roleLevel:0,hoTen:"Quản trị hệ thống",username:u.email};
  }else{
    let d;try{d=await D.getDoc(D.doc(db,"users",u.uid))}catch(e){await A.signOut(auth);return showLogin(viMsg(e))}
    if(!d.exists()||d.data().trangThai!=="Đang hoạt động"){await A.signOut(auth);return showLogin("Tài khoản đã bị khóa hoặc chưa được cấp.")}
    S.me={...d.data(),id:u.uid,admin:false,username:u.email.split("@")[0]};
  }
  login.close();$("#out").hidden=false;$("#who").textContent=S.me.hoTen+" - "+(S.me.admin?"Quản trị":S.me.chucVu);
  const sub=(key,col,q)=>S.unsub.push(D.onSnapshot(q||D.collection(db,col),s=>{S[key]=s.docs.map(x=>({...x.data(),id:x.id}));soft()},err=>toast("Lỗi đọc dữ liệu: "+viMsg(err))));
  sub("users","users");sub("groups","taskGroups");sub("tasks","tasks");sub("ev","evidences");
  if(S.me.admin){sub("logs","auditLogs",D.query(D.collection(db,"auditLogs"),D.orderBy("timestamp","desc"),D.limit(200)));
    S.unsub.push(D.onSnapshot(D.collection(db,"userPrivate"),s=>{S.priv={};s.docs.forEach(x=>S.priv[x.id]=x.data());soft()}))}
  go("home");
  if(!S.me.admin&&S.me.canDoiMatKhau)forcePw();
});
const NAV=[["home","Trang chủ (Dashboard)"],["tasks","Quản lý nhiệm vụ"],["groups","Nhóm nhiệm vụ"],["users","Cán bộ & Phân quyền","a"],["search","Tìm kiếm & Tra cứu"],["rep","Báo cáo & Thống kê"],["ev","Tài liệu kiểm chứng"],["logs","Nhật ký thao tác","a"]];
function go(v,f={}){S.view=v;S.filter=f;render()}
function render(){
  if(!S.me){$("#nav").innerHTML="";$("#main").innerHTML="";return}
  $("#dt").textContent=fmt(today());$("#nav").innerHTML=NAV.filter(n=>!n[2]||S.me.admin).map(([k,l])=>`<button class="${S.view===k?"on":""}" data-go="${k}">${l}</button>`).join("");
  $("#main").innerHTML={home,tasks:tasksView,groups:groupsView,rep:repView,users:usersView,logs:logsView,ev:evView,search:()=>tasksView().replace("Nhiệm vụ đã giao","Tìm kiếm và tra cứu")}[S.view]();
  if(["tasks","home","search"].includes(S.view))list();
  if(["home","rep"].includes(S.view))drawCharts();
}

/* ---- Trang chủ ---- */
const TH='<tr><th>Mã CV</th><th>Tên nhiệm vụ</th><th>Nhóm nhiệm vụ</th><th>Cán bộ chủ trì</th><th>Thời hạn</th><th>Tiến độ</th><th>Trạng thái</th><th>Cảnh báo màu</th><th class="no-print">Thao tác</th></tr>';
function home(){const all=getTasks(),n=f=>getTasks(f).length,done=n({color:"xanh"}),rate=all.length?(done/all.length*100).toFixed(1):"0.0";
  const K=(l,v,c,f)=>`<button class="kpi ${c}" data-go="tasks" data-f='${JSON.stringify(f)}'>${l}<b>${v}</b></button>`;
  return`<section class="card search"><h3>TÌM KIẾM VÀ TRA CỨU CÔNG VIỆC</h3><div class="sbar">
  <input id="q" placeholder="Nhập mã công việc (VD: CV-001), tên nhiệm vụ, từ khóa..." value="${esc(S.filter.q||"")}">
  <select data-fk="color"><option value="">-- Tất cả cảnh báo màu --</option>${[["do","Đỏ"],["vang","Vàng"],["xanh","Xanh"]].map(([k,v])=>`<option value="${k}" ${S.filter.color===k?"selected":""}>${v} (${n({color:k})})</option>`).join("")}</select>
  <button class="nv" data-a="search">Tra cứu ngay</button>${isLead()?`<button class="rd" data-a="taskNew">+ Giao nhiệm vụ mới</button>`:""}</div></section>
  <div class="grid">${K("Tổng nhiệm vụ",all.length,"",{})}${K("Đã hoàn thành (Xanh)",done,"xanh",{color:"xanh"})}${K("Đang thực hiện",n({status:ST[1]}),"",{status:ST[1]})}${K("Chưa bắt đầu",n({status:ST[0]}),"",{status:ST[0]})}${K("Sắp đến hạn (Vàng)",n({color:"vang"}),"vang",{color:"vang"})}${K("Quá hạn / cần đôn đốc (Đỏ)",n({color:"do"}),"do",{color:"do"})}<div class="kpi">Tỷ lệ hoàn thành<b>${rate}%</b></div></div>
  <section class="card red"><div class="ct"><h3>DANH SÁCH CÔNG VIỆC CẦN CHỈ ĐẠO, ĐÔN ĐỐC (MÀU ĐỎ VÀ VÀNG)</h3><small>Tự động phân loại theo ngày đối chiếu và xác nhận hoàn thành</small></div><div id="list"></div></section>${chartsHtml()}`}
function evView(){return`<h2>Tài liệu kiểm chứng</h2><div class="card tw"><table><tr><th>Mã CV</th><th>Tài liệu</th><th>Loại</th><th>Mô tả</th></tr>${S.ev.filter(e=>{const t=S.tasks.find(x=>x.id===e.taskId);return t&&canSee(t)}).map(e=>`<tr><td>${esc(e.maCV)}</td><td><a href="#" data-a="vev" data-id="${e.id}">${esc(e.tenTaiLieu)}</a><small>${esc(e.tenTep||"")}</small></td><td>${esc(e.loaiTaiLieu)}</td><td>${esc(e.moTa)}</td></tr>`).join("")||"<tr><td colspan=4>Chưa có tài liệu. Dùng nút Minh chứng ở từng nhiệm vụ để thêm.</td></tr>"}</table></div>`}

/* ---- Nhiệm vụ ---- */
function tasksView(){const f=S.filter;
  return`<h2>Quản lý nhiệm vụ</h2><div class="bar no-print"><input id="q" placeholder="Tìm kiếm..." value="${esc(f.q||"")}">
  <select data-fk="color"><option value="">Mọi màu</option>${Object.entries(CN).map(([k,v])=>`<option value="${k}" ${f.color===k?"selected":""}>${v}</option>`).join("")}</select>
  <select data-fk="status"><option value="">Mọi trạng thái</option>${ST.map(s=>`<option ${f.status===s?"selected":""}>${s}</option>`).join("")}</select>
  <select data-fk="nhomId"><option value="">Mọi nhóm</option>${S.groups.map(g=>`<option value="${g.id}" ${f.nhomId===g.id?"selected":""}>${esc(g.tenNhom)}</option>`).join("")}</select>
  <button class="btn" data-go="tasks" data-f='{}'>Xóa lọc</button>${isLead()?`<button class="btn pri" data-a="taskNew">Thêm nhiệm vụ</button>`:""}</div><div id="list"></div>`}
function list(){const el=$("#list");if(!el)return;let ts=getTasks(S.filter);if(S.view==="home"&&!S.filter.color)ts=ts.filter(t=>color(t)!=="xanh");
  ts.sort((a,b)=>a.thoiHan.localeCompare(b.thoiHan));
  el.innerHTML=ts.length?`<div class="tw"><table>${TH}${ts.map(row).join("")}</table></div>`:"<p>Không có nhiệm vụ phù hợp.</p>"}
function row(t){const d=dayDiff(t.thoiHan),c=color(t),done=t.trangThai===ST[3],p=t.tyLeHoanThanh||0;
  const bd=done?"Đã hoàn thành":d<0?`Quá hạn ${String(-d).padStart(2,"0")} ngày`:d===0?"Đến hạn hôm nay":`Còn ${String(d).padStart(2,"0")} ngày`;
  const mine=t.canBoChuTriUid===S.me.id||(t.canBoPhoiHopUids||[]).includes(S.me.id);
  return`<tr class="r-${c}"><td><b>${esc(t.maCV)}</b></td>
  <td><b>${esc(t.tenNhiemVu)}</b>${S.ev.filter(e=>e.taskId===t.id).map(e=>`<small><a href="#" data-a="vev" data-id="${e.id}">${esc(e.tenTaiLieu)}</a></small>`).join("")}</td>
  <td>${esc(t.tenNhom)}</td><td>${esc(uname(t.canBoChuTriUid))}</td>
  <td><b>${fmt(t.thoiHan)}</b>${t.thoiHanGoc!==t.thoiHan?`<small>Hạn gốc ${fmt(t.thoiHanGoc)}</small>`:""}</td>
  <td><div class="pg"><i style="width:${p}%"></i></div><small>${p}%</small></td><td>${esc(t.trangThai)}</td><td><span class="bd ${c}">${bd}</span></td>
  <td class="act no-print">${mine||isLead()?`<button data-a="prog" data-id="${t.id}">Tiến độ</button>`:""}<button data-a="ev" data-id="${t.id}">Minh chứng</button>
  ${isLead()&&t.trangThai===ST[2]?`<button class="pri" data-a="ok" data-id="${t.id}">Xác nhận hoàn thành</button>`:""}
  ${isLead()?`<button data-a="taskEdit" data-id="${t.id}">Sửa</button><button class="danger" data-a="taskDel" data-id="${t.id}">Xóa</button>`:""}</td></tr>`}
const uOpts=()=>S.users.filter(u=>!u.id.startsWith("slot_")).map(u=>[u.id,`${u.hoTen} - ${u.chucVu}`]);
function taskForm(t={}){
  form(t.id?"Điều chỉnh nhiệm vụ":"Thêm nhiệm vụ",[{k:"maCV",l:"Mã công việc",r:1},{k:"tenNhiemVu",l:"Tên nhiệm vụ",r:1},{k:"noiDung",l:"Nội dung",t:"textarea"},{k:"canCuGiao",l:"Căn cứ giao"},
  {k:"nhomId",l:"Nhóm nhiệm vụ",t:"select",o:S.groups.map(g=>[g.id,g.tenNhom])},{k:"canBoChuTriUid",l:"Cán bộ chủ trì",t:"select",o:uOpts()},{k:"canBoPhoiHopUids",l:"Cán bộ phối hợp",t:"multi",o:uOpts()},
  {k:"ngayGiao",l:"Ngày giao",t:"date",d:today()},{k:"thoiHan",l:"Thời hạn",t:"date",r:1},{k:"mucDoUuTien",l:"Mức độ ưu tiên",t:"select",o:["Thấp","Trung bình","Cao","Khẩn"].map(x=>[x,x])},{k:"ketQuaCanDat",l:"Kết quả cần đạt",t:"textarea"},{k:"ghiChu",l:"Ghi chú",t:"textarea"}],t,v=>{
    const g=S.groups.find(x=>x.id===v.nhomId);v.tenNhom=g?.tenNhom||"";
    if(t.id){v.id=t.id;v.thoiHanGoc=t.thoiHanGoc||t.thoiHan;upsert("tasks",v);log("Sửa nhiệm vụ",t.id,`${v.maCV}: hạn ${fmt(t.thoiHan)} sang ${fmt(v.thoiHan)}`)}
    else{Object.assign(v,{id:uid(),nguoiGiaoUid:S.me.id,thoiHanGoc:v.thoiHan,trangThai:ST[0],tyLeHoanThanh:0});upsert("tasks",v);log("Giao nhiệm vụ",v.id,v.maCV)}})}

/* ---- Nhóm nhiệm vụ ---- */
function groupsView(){return`<h2>Nhóm nhiệm vụ</h2>${isLead()?`<div class="bar"><button class="btn pri" data-a="grpNew">Thêm nhóm</button>${S.groups.length?"":`<button class="btn" data-a="seedGroups">Tạo 3 nhóm mẫu</button>`}</div>`:""}
  <div class="tw"><table><tr><th>Nhóm</th><th>Phụ trách</th><th>Đỏ</th><th>Vàng</th><th>Xanh</th><th></th></tr>${S.groups.map(g=>`<tr><td><b>${esc(g.tenNhom)}</b><small>${esc(g.maNhom)}: ${esc(g.moTa)}</small></td><td>${esc(uname(g.nguoiPhuTrachUid))}</td>
  ${["do","vang","xanh"].map(c=>`<td><button class="btn" data-go="tasks" data-f='{"nhomId":"${g.id}","color":"${c}"}'>${getTasks({nhomId:g.id,color:c}).length}</button></td>`).join("")}
  <td class="act">${isLead()?`<button data-a="grpEdit" data-id="${g.id}">Sửa</button><button class="danger" data-a="grpDel" data-id="${g.id}">Xóa</button>`:""}</td></tr>`).join("")}</table></div>`}
function grpForm(g={}){form(g.id?"Sửa nhóm":"Thêm nhóm",[{k:"maNhom",l:"Mã nhóm",r:1},{k:"tenNhom",l:"Tên nhóm",r:1},{k:"moTa",l:"Mô tả",t:"textarea"},{k:"nguoiPhuTrachUid",l:"Người phụ trách",t:"select",o:uOpts()}],g,v=>{
  v.id=g.id||uid();upsert("groups",v);if(g.id)S.tasks.filter(t=>t.nhomId===g.id).forEach(t=>upsert("tasks",{id:t.id,tenNhom:v.tenNhom}));log(g.id?"Sửa nhóm":"Thêm nhóm",v.id,v.tenNhom)})}

/* ---- Báo cáo ---- */

/* ---- Biểu đồ thống kê ---- */
let CH=[];
function chartsHtml(){return`<div class="charts">${[["c1","Biểu đồ tỷ lệ hoàn thành và cảnh báo màu"],["c2","Biểu đồ kết quả thực hiện theo cán bộ"],["c3","Biểu đồ số lượng nhiệm vụ theo nhóm"],["c4","Biểu đồ nhiệm vụ theo tháng"]].map(([i,t])=>`<div class="card chart"><h3>${t}</h3><div class="cv"><canvas id="${i}"></canvas></div></div>`).join("")}</div>`}
function drawCharts(){CH.forEach(c=>c.destroy());CH=[];if(!window.Chart||!$("#c1"))return;
  const cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue(n).trim(),txt=v("--mute"),grid=v("--line");
  const G=v("--xanh"),R=v("--do"),Y="#f2b800",GOLD="#e0a800",B=v("--grn");
  const ts=S.view==="rep"?getTasks({from:S.filter.from,to:S.filter.to}):getTasks();
  Chart.defaults.font.family='"Be Vietnam Pro",system-ui,sans-serif';Chart.defaults.color=txt;
  const cnt=k=>ts.filter(t=>color(t)===k).length,by=f=>{const m={};ts.forEach(t=>{const k=f(t);(m[k]??=[]).push(t)});return m};
  const sc={x:{ticks:{color:txt},grid:{color:grid}},y:{beginAtZero:true,ticks:{color:txt,precision:0},grid:{color:grid}}};
  const base={responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom",labels:{color:txt,boxWidth:14}}}};
  const mk=(id,cfg)=>CH.push(new Chart($("#"+id),cfg));
  mk("c1",{type:"doughnut",data:{labels:["Đã hoàn thành (Xanh)","Sắp đến hạn (Vàng)","Chưa hoàn thành / Quá hạn (Đỏ)"],datasets:[{data:[cnt("xanh"),cnt("vang"),cnt("do")],backgroundColor:[G,Y,R],borderWidth:0}]},options:{...base,cutout:"55%"}});
  const o=by(t=>uname(t.canBoChuTriUid)||"Chưa phân công"),onm=Object.keys(o);
  mk("c2",{type:"bar",data:{labels:onm,datasets:[{label:"Tổng giao",data:onm.map(k=>o[k].length),backgroundColor:GOLD},{label:"Đã hoàn thành",data:onm.map(k=>o[k].filter(t=>color(t)==="xanh").length),backgroundColor:G}]},options:{...base,scales:sc}});
  const g=by(t=>t.tenNhom||"Chưa phân nhóm"),gn=Object.keys(g);
  mk("c3",{type:"bar",data:{labels:gn,datasets:[{label:"Số nhiệm vụ",data:gn.map(k=>g[k].length),backgroundColor:B}]},options:{...base,indexAxis:"y",scales:{x:{beginAtZero:true,ticks:{color:txt,precision:0},grid:{color:grid}},y:{ticks:{color:txt},grid:{display:false}}}}});
  const m=by(t=>(t.ngayGiao||"").slice(0,7)),mn=Object.keys(m).filter(Boolean).sort();
  mk("c4",{type:"line",data:{labels:mn.map(k=>k.slice(5)+"/"+k.slice(0,4)),datasets:[{label:"Nhiệm vụ giao",data:mn.map(k=>m[k].length),borderColor:R,backgroundColor:R,tension:.3},{label:"Đã hoàn thành",data:mn.map(k=>m[k].filter(t=>color(t)==="xanh").length),borderColor:G,backgroundColor:G,tension:.3}]},options:{...base,scales:sc}});
}
function agg(key,nameOf,fk,dt){const rows={};getTasks(dt).forEach(t=>{(rows[t[key]||""]??=[]).push(t)});
  const btn=(n,k,c)=>k?`<button class="btn" data-go="rep" data-f='${JSON.stringify({[fk]:k,...(c?{color:c}:{}),...dt})}'>${n}</button>`:n;
  const R=Object.entries(rows).sort((a,b)=>b[1].length-a[1].length);
  return`<div class="tw"><table><tr><th>Tên</th><th>Tổng giao</th><th>Hoàn thành (Xanh)</th><th>Sắp đến hạn (Vàng)</th><th>Cần đôn đốc (Đỏ)</th><th>Tỷ lệ hoàn thành</th></tr>${R.map(([k,a])=>{const c=x=>a.filter(t=>color(t)===x).length;return`<tr><td><b>${esc(nameOf(k))}</b></td><td>${btn(a.length,k)}</td><td>${btn(c("xanh"),k,"xanh")}</td><td>${btn(c("vang"),k,"vang")}</td><td>${btn(c("do"),k,"do")}</td><td>${(c("xanh")/a.length*100).toFixed(1)}%</td></tr>`}).join("")||"<tr><td colspan=6>Chưa có dữ liệu.</td></tr>"}</table></div>`}

function repView(){const f=S.filter,dt={from:f.from,to:f.to},on=x=>JSON.stringify({...x,...dt})===JSON.stringify(f)?"on":"";
  const cards=[["Tổng số",{}],...ST.map(s=>[s,{status:s}]),...Object.entries(CN).map(([k,v])=>[v,{color:k}])];const by={};
  getTasks(f).forEach(t=>(by[t.tenNhom||"Chưa phân nhóm"]??=[]).push(t));
  return`<h2>Báo cáo và thống kê</h2>
  <div class="card"><div class="bar" style="margin:0"><label style="margin:0">Từ ngày giao<input type="date" data-fk="from" value="${f.from||""}"></label><label style="margin:0">Đến ngày giao<input type="date" data-fk="to" value="${f.to||""}"></label><button class="btn" data-go="rep" data-f='{}' style="align-self:end">Xóa lọc</button></div><small>Ngày đối chiếu ${fmt(today())} (giờ Việt Nam)</small></div>
  <div class="grid">${cards.map(([l,x])=>`<button class="kpi ${x.color||""} ${on(x)}" data-go="rep" data-f='${JSON.stringify({...x,...dt})}'>${l}<b>${getTasks({...x,...dt}).length}</b></button>`).join("")}</div>
  ${chartsHtml()}
  <div class="card"><h3>Thống kê theo cán bộ chủ trì</h3>${agg("canBoChuTriUid",id=>uname(id)||"Chưa phân công","chuTri",dt)}</div>
  <div class="card"><h3>Thống kê theo nhóm nhiệm vụ</h3>${agg("nhomId",id=>S.groups.find(g=>g.id===id)?.tenNhom||"Chưa phân nhóm","nhomId",dt)}</div>
  <h3 style="margin:18px 0 6px">Danh sách nhiệm vụ theo bộ lọc đang chọn: ${getTasks(f).length}</h3>
  ${Object.entries(by).map(([g,a])=>`<div class="grp">${esc(g)} (${a.length})</div><div class="tw"><table>${TH}${a.map(row).join("")}</table></div>`).join("")||"<p>Không có dữ liệu.</p>"}`}

/* ---- Cán bộ ---- */
function usersView(){return`<h2>Cán bộ và phân quyền</h2><div class="bar"><button class="btn pri" data-a="userNew">Thêm cán bộ</button><button class="btn" data-a="xlsTpl">Tải file Excel mẫu</button><button class="btn" data-a="xlsImp">Nhập cán bộ từ Excel</button><input type="file" id="xlsFile" accept=".xlsx,.xls,.csv" hidden>${S.users.length?"":`<button class="btn" data-a="seed">Khởi tạo 16 vị trí định biên</button>`}</div>
  <div class="tw"><table><tr><th>Cán bộ</th><th>Chức vụ</th><th>Tài khoản</th><th>Trạng thái</th><th></th></tr>${[...S.users].sort((a,b)=>a.id.localeCompare(b.id)).map(full).map(u=>`<tr><td><b>${esc(u.hoTen)}</b><small>${esc(u.maCanBo)} - ${esc(u.capBac)}</small>${u.ngaySinh?`<small>Sinh ngày ${esc(u.ngaySinh)}</small>`:""}</td><td>${esc(u.chucVu)}<small>${esc(u.toCongTac)}</small></td><td>${esc(u.username)}</td><td>${esc(u.trangThai)}</td>
  <td class="act"><button data-a="userEdit" data-id="${u.id}">${u.username?"Sửa":"Cấp tài khoản"}</button>${u.username?`<button data-a="rpw" data-id="${u.id}">Reset mật khẩu</button><button data-a="lock" data-id="${u.id}">${u.trangThai==="Đã khóa"?"Mở khóa":"Khóa"}</button>`:""}<button class="danger" data-a="userDel" data-id="${u.id}">Xóa</button></td></tr>`).join("")}</table></div>`}
function userForm(u0={}){const u=u0.id?full(u0):{},acc=!u.username;
  const dOk=d=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);if(!m)return false;const x=new Date(+m[3],+m[2]-1,+m[1]);return x.getFullYear()==m[3]&&x.getMonth()==m[2]-1&&x.getDate()==m[1]&&x<=new Date()};
  form(u.id?(acc?"Cấp tài khoản":"Sửa cán bộ"):"Thêm cán bộ",[{k:"hoTen",l:"Họ và tên",r:1},{k:"ngaySinh",l:"Ngày tháng năm sinh",r:1,ph:"dd/mm/yyyy"},{k:"maCanBo",l:"Số CCCD / Mã cán bộ",r:1,ph:"12 chữ số"},{k:"capBac",l:"Cấp bậc"},{k:"chucVu",l:"Chức vụ"},{k:"toCongTac",l:"Tổ công tác"},{k:"soDienThoai",l:"Số điện thoại"},
  {k:"username",l:"Tên đăng nhập"},{k:"password",l:acc?"Mật khẩu đăng nhập":"Mật khẩu mới",t:"password",r:acc},
  {k:"roleLevel",l:"Nhóm quyền",t:"select",o:[["1","1 - Trưởng CAX"],["2","2 - Phó Trưởng CAX"],["3","3 - Cán bộ thực hiện"]]},
  {k:"trangThai",l:"Trạng thái",t:"select",o:[["Đang hoạt động","Đang hoạt động"],["Đã khóa","Đã khóa"],["Chưa cấp tài khoản","Chưa cấp tài khoản"]]}],
  {...u,roleLevel:String(u.roleLevel||3),trangThai:acc?"Đang hoạt động":u.trangThai},async v=>{
    const {password,...r}=v;r.roleLevel=Number(r.roleLevel)||3;
    if(!/^\d{12}$/.test(r.maCanBo)&&r.maCanBo!==u.maCanBo)throw new Error("Số CCCD phải gồm đúng 12 chữ số");
    if(!dOk(r.ngaySinh))throw new Error("Ngày sinh không hợp lệ, nhập đúng dạng dd/mm/yyyy");
    if(Object.entries(S.priv).some(([id,p])=>id!==u.id&&p.maCanBo===r.maCanBo))throw new Error("Số CCCD (mã cán bộ) đã tồn tại");
    r.username=(r.username||r.maCanBo).toLowerCase();
    if(!/^[a-z0-9._-]{3,40}$/.test(r.username))throw new Error("Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới, gạch nối (3 đến 40 ký tự)");
    if(!acc&&r.username!==u.username)throw new Error("Không đổi được tên đăng nhập của tài khoản đã cấp");
    if((acc||password)&&(password||"").length<6)throw new Error("Mật khẩu đăng nhập tối thiểu 6 ký tự");
    const pub={hoTen:r.hoTen,capBac:r.capBac,chucVu:r.chucVu,toCongTac:r.toCongTac,nhomPhuTrach:u.nhomPhuTrach||r.toCongTac,roleLevel:r.roleLevel,vaiTro:["","Trưởng CAX","Phó Trưởng CAX","Cán bộ"][r.roleLevel],trangThai:acc&&r.trangThai==="Chưa cấp tài khoản"?"Đang hoạt động":r.trangThai};
    const prv={maCanBo:r.maCanBo,ngaySinh:r.ngaySinh,soDienThoai:r.soDienThoai,username:r.username};
    if(acc){const id=await createAccount(r.username,password);
      await D.setDoc(D.doc(db,"users",id),{...pub,uid:id,canDoiMatKhau:true,createdAt:D.serverTimestamp()});await D.setDoc(D.doc(db,"userPrivate",id),prv);
      if(u.id&&u.id.startsWith("slot_"))await D.deleteDoc(D.doc(db,"users",u.id));await log("Cấp tài khoản",id,r.hoTen)}
    else{await D.setDoc(D.doc(db,"users",u.id),pub,{merge:true});await D.setDoc(D.doc(db,"userPrivate",u.id),prv,{merge:true});
      if(password){await adminApi({action:"resetPassword",uid:u.id,password});await D.setDoc(D.doc(db,"users",u.id),{canDoiMatKhau:true},{merge:true})}await log("Sửa cán bộ",u.id,r.hoTen)}
  })}
/* ---- Nhập cán bộ từ Excel ---- */
const NOXLS="Chưa tải được thư viện Excel, hãy kiểm tra kết nối mạng rồi tải lại trang.";
const XCOLS=[["hoTen","Họ và tên"],["ngaySinh","Ngày sinh"],["maCanBo","Số CCCD"],["capBac","Cấp bậc"],["chucVu","Chức vụ"],["toCongTac","Tổ công tác"],["soDienThoai","Số điện thoại"],["username","Tên đăng nhập"],["password","Mật khẩu"],["roleLevel","Nhóm quyền"]];
const nrm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[đĐ]/g,"d").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const HMAP={"ho va ten":"hoTen","ho ten":"hoTen","ngay sinh":"ngaySinh","ngay thang nam sinh":"ngaySinh","so cccd":"maCanBo","cccd":"maCanBo","ma can bo":"maCanBo","cap bac":"capBac","chuc vu":"chucVu","to cong tac":"toCongTac","so dien thoai":"soDienThoai","dien thoai":"soDienThoai","sdt":"soDienThoai","ten dang nhap":"username","mat khau":"password","nhom quyen":"roleLevel"};
const ROLE=["","Trưởng CAX","Phó Trưởng CAX","Cán bộ"],ROLEPOS=["","Trưởng Công an xã","Phó Trưởng CAX","Cán bộ"];
const cs=v=>v==null?"":String(v).trim();
const p2=n=>String(n).padStart(2,"0");
const serial=n=>{const d=new Date(Math.round((n-25569)*864e5));return p2(d.getUTCDate())+"/"+p2(d.getUTCMonth()+1)+"/"+d.getUTCFullYear()};
function normDob(v){if(typeof v==="number")return serial(v);const s=cs(v);let m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s);if(m)return p2(m[1])+"/"+p2(m[2])+"/"+m[3];m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);if(m)return p2(m[3])+"/"+p2(m[2])+"/"+m[1];return s}
const dobOk=d=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);if(!m)return false;const x=new Date(+m[3],+m[2]-1,+m[1]);return x.getFullYear()==m[3]&&x.getMonth()==m[2]-1&&x.getDate()==m[1]&&x<=new Date()};
// aoa: mảng các dòng đọc từ Excel. Tìm dòng tiêu đề (có cột "Họ và tên"), bỏ dòng trống
function parseSheet(aoa){const hi=aoa.findIndex(r=>r.some(c=>["ho va ten","ho ten"].includes(nrm(c))));if(hi<0)return[];
  const cols={};aoa[hi].forEach((h,i)=>{const k=HMAP[nrm(h)];if(k&&!(k in cols))cols[k]=i});
  return aoa.slice(hi+1).map((r,i)=>{const o={n:hi+i+2};Object.keys(cols).forEach(k=>o[k]=r[cols[k]]);return o}).filter(o=>XCOLS.some(([k])=>cs(o[k])!==""))}
function checkRows(rows){const seenC=new Set(),seenU=new Set(),exU=new Set(Object.values(S.priv).map(p=>p.username)),exC=new Set(Object.values(S.priv).map(p=>p.maCanBo));
  const slots=S.users.filter(u=>u.id.startsWith("slot_")).sort((a,b)=>a.id.localeCompare(b.id)),used=new Set();
  return rows.map(r=>{const v={hoTen:cs(r.hoTen),ngaySinh:normDob(r.ngaySinh),capBac:cs(r.capBac),chucVu:cs(r.chucVu),toCongTac:cs(r.toCongTac),username:cs(r.username).toLowerCase(),password:r.password==null?"":String(r.password)};
    let c=cs(r.maCanBo).replace(/[\s.]/g,"");if(/^\d{9,11}$/.test(c))c=c.padStart(12,"0");v.maCanBo=c;   // Excel hay làm mất số 0 đầu của CCCD
    let ph=cs(r.soDienThoai).replace(/[\s.]/g,"");if(/^\d{9}$/.test(ph))ph="0"+ph;v.soDienThoai=ph;
    const rl=cs(r.roleLevel)===""?3:Number(cs(r.roleLevel));v.roleLevel=rl;let err="";
    if(!v.hoTen)err="Thiếu họ và tên";else if(!dobOk(v.ngaySinh))err="Ngày sinh không hợp lệ";else if(!/^\d{12}$/.test(c))err="Số CCCD phải đủ 12 chữ số";else if(![1,2,3].includes(rl))err="Nhóm quyền chỉ nhận 1, 2 hoặc 3";
    else{v.username=v.username||c;
      if(!/^[a-z0-9._-]{3,40}$/.test(v.username))err="Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới, gạch nối";
      else if(v.password.length<6)err="Mật khẩu tối thiểu 6 ký tự";
      else if(seenC.has(c)||exC.has(c))err="Số CCCD bị trùng";
      else if(seenU.has(v.username)||exU.has(v.username))err="Tên đăng nhập bị trùng"}
    if(!err){seenC.add(c);seenU.add(v.username);v.chucVu=v.chucVu||ROLEPOS[rl];
      const free=slots.filter(s=>!used.has(s.id)&&Number(s.roleLevel)===rl),s=(v.toCongTac&&free.find(x=>nrm(x.toCongTac)===nrm(v.toCongTac)))||free[0];
      if(s){used.add(s.id);v.slot=s}}
    return{n:r.n,v,err}})}
async function provisionOne(v){const s=v.slot,id=await createAccount(v.username,v.password),toCong=v.toCongTac||s?.toCongTac||"";
  await D.setDoc(D.doc(db,"users",id),{hoTen:v.hoTen,capBac:v.capBac,chucVu:v.chucVu,toCongTac:toCong,nhomPhuTrach:s?.nhomPhuTrach||toCong,roleLevel:v.roleLevel,vaiTro:ROLE[v.roleLevel],trangThai:"Đang hoạt động",uid:id,canDoiMatKhau:true,createdAt:D.serverTimestamp()});
  await D.setDoc(D.doc(db,"userPrivate",id),{maCanBo:v.maCanBo,ngaySinh:v.ngaySinh,soDienThoai:v.soDienThoai,username:v.username});
  if(s)await D.deleteDoc(D.doc(db,"users",s.id));await log("Cấp tài khoản",id,v.hoTen)}
function importPreview(items){const d=$("#dlg"),good=items.filter(x=>!x.err);
  d.innerHTML=`<h3>Nhập cán bộ từ Excel</h3><p>${good.length} dòng hợp lệ, ${items.length-good.length} dòng có lỗi (dòng lỗi sẽ bị bỏ qua).</p><div class="tw"><table><tr><th>Dòng</th><th>Họ và tên</th><th>Số CCCD</th><th>Nhóm quyền</th><th>Vị trí</th><th>Kết quả</th></tr>${items.map((x,i)=>`<tr><td>${x.n}</td><td>${esc(x.v.hoTen)}</td><td>${esc(x.v.maCanBo)}</td><td>${esc(x.v.roleLevel)}</td><td>${x.err?"":x.v.slot?esc(x.v.slot.chucVu+" - "+x.v.slot.toCongTac):"Thêm mới"}</td><td id="xr${i}" ${x.err?'style="color:var(--do)"':""}>${x.err?esc(x.err):"Sẵn sàng"}</td></tr>`).join("")}</table></div><p><small>Nhập xong, hãy xóa tệp Excel vì có chứa mật khẩu.</small></p><div class="row"><button type="button" data-a="x">Đóng</button><button type="button" class="pri" id="xgo" ${good.length?"":"disabled"}>Nhập ${good.length} cán bộ</button></div>`;
  $("#xgo").onclick=async()=>{const go=$("#xgo");go.disabled=true;let ok=0,bad=0;
    for(let i=0;i<items.length;i++){if(items[i].err)continue;const c=$("#xr"+i);c.textContent="Đang tạo...";
      try{await provisionOne(items[i].v);c.textContent="Đã tạo";c.style.color="var(--xanh)";ok++}catch(e){c.textContent=viMsg(e);c.style.color="var(--do)";bad++}}
    go.textContent=`Hoàn tất: ${ok} thành công, ${bad} lỗi`;await log("Nhập cán bộ từ Excel","",`${ok} thành công, ${bad} lỗi`)};
  d.showModal()}
function xlsTemplate(){if(!window.XLSX)return toast(NOXLS);const head=XCOLS.map(c=>c[1]),ws=XLSX.utils.aoa_to_sheet([head]);ws["!cols"]=head.map(h=>({wch:Math.max(16,h.length+4)}));
  [2,5,6,7,8].forEach(c=>{for(let r=1;r<=200;r++)ws[XLSX.utils.encode_cell({r,c})]={t:"s",v:"",z:"@"}});ws["!ref"]=XLSX.utils.encode_range({s:{r:0,c:0},e:{r:200,c:9}});   // cột số để dạng văn bản, giữ số 0 đầu
  const help=XLSX.utils.aoa_to_sheet([["HƯỚNG DẪN NHẬP CÁN BỘ TỪ EXCEL"],[""],["1. Điền mỗi cán bộ một dòng ở trang Danh sach can bo, không đổi tên các cột."],["2. Ngày sinh nhập dạng dd/mm/yyyy, ví dụ 15/05/1990."],["3. Số CCCD gồm đúng 12 chữ số, giữ cả số 0 ở đầu."],["4. Tên đăng nhập có thể để trống, khi đó dùng số CCCD."],["5. Mật khẩu bắt buộc, tối thiểu 6 ký tự."],["6. Nhóm quyền: 1 là Trưởng CAX, 2 là Phó Trưởng CAX, 3 là Cán bộ thực hiện. Để trống thì tính là 3."],["7. Cấp bậc, Chức vụ, Tổ công tác, Số điện thoại có thể để trống."],["8. Phần mềm tự xếp cán bộ vào vị trí định biên còn trống có cùng nhóm quyền và tổ công tác; hết vị trí thì thêm mới."],["9. Nhập xong hãy xóa tệp Excel vì có chứa mật khẩu."],[""],["Ví dụ một dòng:"],head,["Nguyễn Văn An","15/05/1990","066123456789","Thượng úy","Cán bộ","Tham mưu tổng hợp","0905123456","","Matkhau@1","3"]]);
  help["!cols"]=[{wch:110}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Danh sach can bo");XLSX.utils.book_append_sheet(wb,help,"Huong dan");XLSX.writeFile(wb,"Mau_nhap_can_bo.xlsx")}
document.addEventListener("change",async e=>{if(e.target.id!=="xlsFile")return;const f=e.target.files[0];e.target.value="";if(!f)return;if(!window.XLSX)return toast(NOXLS);
  try{const wb=XLSX.read(await f.arrayBuffer(),{type:"array"}),rows=parseSheet(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:""}));
    if(!rows.length)return toast("Không đọc được dòng cán bộ nào. Hãy dùng đúng tệp mẫu và điền từ dòng thứ 2.");if(rows.length>200)return toast("Mỗi lần nhập tối đa 200 dòng");importPreview(checkRows(rows))}
  catch(err){toast("Không đọc được tệp Excel: "+viMsg(err))}});
function logsView(){return`<h2>Nhật ký thao tác</h2><div class="tw"><table><tr><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Chi tiết</th></tr>${S.logs.map(l=>`<tr><td>${(l.timestamp?.toDate?.()||new Date()).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</td><td>${esc(l.actorUsername)}</td><td>${esc(l.action)}</td><td>${esc(l.details)}</td></tr>`).join("")||"<tr><td colspan=4>Chưa có thao tác.</td></tr>"}</table></div>`}

/* ---- Sự kiện ---- */
const ask=m=>confirm(m);
const H={
  x:()=>$("#dlg").close(),
  xlsTpl:()=>xlsTemplate(),xlsImp:()=>{if(!window.XLSX)return toast(NOXLS);$("#xlsFile").click()},
  seedGroups:async()=>{for(const [m,t,d] of [["TMTH","Tham mưu tổng hợp","Báo cáo, sơ kết, văn bản"],["TSAN","Trinh sát an ninh","Nắm tình hình địa bàn"],["PCTP","Phòng chống tội phạm","Tuần tra, kiểm soát"]])await upsert("groups",{id:uid(),maNhom:m,tenNhom:t,moTa:d,nguoiPhuTrachUid:"",thanhVienUids:[],createdAt:D.serverTimestamp()});await log("Tạo nhóm mẫu","","")},
  vev:id=>{const e=S.ev.find(x=>x.id===id),d=$("#dlg"),pv=e.driveId?`https://drive.google.com/file/d/${encodeURIComponent(e.driveId)}/preview`:"";
    d.innerHTML=`<h3>${esc(e.tenTaiLieu)}</h3><p>${esc(e.tenTep||"")} ${e.kichThuoc?"- "+Math.max(1,Math.round(e.kichThuoc/1024))+" KB":""}</p>${pv?`<iframe src="${esc(pv)}" style="width:100%;height:50vh;border:0"></iframe>`:""}<p><a href="${esc(e.fileUrl)}" target="_blank" rel="noopener">Mở trên Google Drive</a></p><div class="row"><button data-a="x">Đóng</button></div>`;d.showModal()},
  search:()=>go("search",{...S.filter}),
  cpw:()=>{if(!S.me)return;if(S.me.admin)return toast("Tài khoản Quản trị đăng nhập bằng Google, không có mật khẩu.");
    form("Đổi mật khẩu",[{k:"password",l:"Mật khẩu mới",t:"password",r:1}],{},async v=>{if(v.password.length<6)throw new Error("Mật khẩu tối thiểu 6 ký tự");
      try{await A.updatePassword(auth.currentUser,v.password)}catch(e){throw new Error(e.code==="auth/requires-recent-login"?"Phiên đăng nhập đã cũ, hãy đăng xuất rồi đăng nhập lại để đổi mật khẩu":e.message)}
      await log("Đổi mật khẩu",S.me.id,"");toast("Đã đổi mật khẩu")})},
  logout:()=>A.signOut(auth),
  google:async()=>{try{await A.signInWithPopup(auth,new A.GoogleAuthProvider())}catch(e){$("#msg").textContent=viMsg(e)}},
  pwlogin:async()=>{try{await A.signInWithEmailAndPassword(auth,toEmail($("#lu").value),$("#lp").value)}catch{$("#msg").textContent="Sai tên đăng nhập hoặc mật khẩu."}},
  taskNew:()=>taskForm(),taskEdit:id=>taskForm(S.tasks.find(t=>t.id===id)),
  taskDel:id=>{const t=S.tasks.find(x=>x.id===id);if(ask(`Xóa nhiệm vụ "${t.tenNhiemVu}"?`)){del("tasks",id);log("Xóa nhiệm vụ",id,t.maCV);save()}},
  prog:id=>{const t=S.tasks.find(x=>x.id===id);form("Cập nhật tiến độ",[{k:"tyLeHoanThanh",l:"Tỷ lệ hoàn thành",t:"number",d:t.tyLeHoanThanh||0},{k:"ghiChu",l:"Ghi chú",t:"textarea"}],t,v=>{
    const p=Math.min(100,Math.max(0,v.tyLeHoanThanh));upsert("tasks",{id,tyLeHoanThanh:p,ghiChu:v.ghiChu,trangThai:p>=100?ST[2]:p>0?ST[1]:ST[0]});log("Cập nhật tiến độ",id,`${t.maCV}: ${p}%`)})},
  ok:id=>{upsert("tasks",{id,trangThai:ST[3],ngayHoanThanhThucTe:today()});log("Xác nhận hoàn thành",id);save()},
  ev:id=>{const t=S.tasks.find(x=>x.id===id),drive=!!cfg.driveUrl;
    form("Thêm minh chứng",[{k:"tenTaiLieu",l:"Tên tài liệu",r:1},{k:"loaiTaiLieu",l:"Loại tài liệu"},{k:"moTa",l:"Mô tả",t:"textarea"},drive?{k:"tep",l:"Đính kèm tệp Word, PDF, ảnh",t:"file",r:1}:{k:"fileUrl",l:"Liên kết tài liệu Google Drive",t:"url",r:1}],{},async v=>{
      const {tep,...rest}=v;let ex={};
      if(drive){const j=await driveUpload(tep,id);ex={fileUrl:j.url,driveId:j.id,tenTep:j.name,mime:j.mime,kichThuoc:j.size}}
      await upsert("ev",{...rest,...ex,id:uid(),taskId:id,maCV:t.maCV,nguoiTaiLenUid:S.me.id,createdAt:D.serverTimestamp()});await log("Thêm minh chứng",id,v.tenTaiLieu)})},
  grpNew:()=>grpForm(),grpEdit:id=>grpForm(S.groups.find(g=>g.id===id)),
  grpDel:id=>{const g=S.groups.find(x=>x.id===id),n=S.tasks.filter(t=>t.nhomId===id).length;if(ask(`Xóa nhóm "${g.tenNhom}"${n?` (đang có ${n} nhiệm vụ)`:""}?`)){del("groups",id);log("Xóa nhóm",id,g.tenNhom);save()}},
  userNew:()=>userForm(),userEdit:id=>userForm(S.users.find(u=>u.id===id)),
  lock:id=>{const u=S.users.find(x=>x.id===id),t=u.trangThai==="Đã khóa"?"Đang hoạt động":"Đã khóa";upsert("users",{id,trangThai:t});log(t==="Đã khóa"?"Khóa tài khoản":"Mở khóa tài khoản",id,u.username);save()},
  rpw:id=>form("Reset mật khẩu",[{k:"password",l:"Mật khẩu mới",t:"password",r:1}],{},async v=>{if(v.password.length<6)throw new Error("Mật khẩu tối thiểu 6 ký tự");await adminApi({action:"resetPassword",uid:id,password:v.password});await upsert("users",{id,canDoiMatKhau:true});await log("Reset mật khẩu",id,"");toast("Đã đặt lại mật khẩu")}),
  userDel:async id=>{const u=S.users.find(x=>x.id===id);if(!ask(`Xóa cán bộ "${u.hoTen}"?`))return;
    if(id.startsWith("slot_"))await del("users",id);else{try{await adminApi({action:"deleteUser",uid:id})}catch(e){if(!e.needServer)throw e;await del("users",id);await D.deleteDoc(D.doc(db,"userPrivate",id));toast("Đã xóa hồ sơ cán bộ, tài khoản này không đăng nhập được nữa")}}await log("Xóa cán bộ",id,u.hoTen)},
  seed:async()=>{const b=D.writeBatch(db);SEED.forEach(([chucVu,nhom,lv],i)=>b.set(D.doc(db,"users","slot_"+String(i+1).padStart(2,"0")),{hoTen:"Chưa cập nhật",capBac:"",chucVu,toCongTac:nhom,nhomPhuTrach:nhom,roleLevel:lv,vaiTro:["","Trưởng CAX","Phó Trưởng CAX","Cán bộ"][lv],trangThai:"Chưa cấp tài khoản",createdAt:D.serverTimestamp()}));await b.commit();await log("Khởi tạo 16 vị trí","","")}
};
document.addEventListener("click",e=>{const g=e.target.closest("[data-go]");if(g)return go(g.dataset.go,g.dataset.f?JSON.parse(g.dataset.f):{});
  const a=e.target.closest("[data-a]");if(a&&H[a.dataset.a]){e.preventDefault();H[a.dataset.a](a.dataset.id)}});
document.addEventListener("input",e=>{if(e.target.id==="q"){S.filter={...S.filter,q:e.target.value};list()}});
document.addEventListener("change",e=>{const k=e.target.dataset.fk;if(k){S.filter={...S.filter,[k]:e.target.value};if(!e.target.value)delete S.filter[k];S.view==="rep"?render():list()}});
$("#lp").addEventListener("keydown",e=>e.key==="Enter"&&H.pwlogin());

/* ---- Nút hiện/ẩn cho mọi ô mật khẩu (tự áp dụng cả với hộp thoại tạo sau này) ---- */
const SVG=(p)=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const EYE=SVG('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>');
const EYEOFF=SVG('<path d="M17.94 17.94A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>');
function eyeify(){const act=document.activeElement;let moved=false;
  document.querySelectorAll("input[type=password]:not([data-eye])").forEach(inp=>{inp.dataset.eye="1";moved=moved||inp===act;
    const w=document.createElement("span");w.className="pw";inp.before(w);w.append(inp);
    const b=document.createElement("button");b.type="button";b.className="eye";b.title="Hiện mật khẩu";b.setAttribute("aria-label","Hiện mật khẩu");b.innerHTML=EYE;
    b.onclick=()=>{const show=inp.type==="password";inp.type=show?"text":"password";b.innerHTML=show?EYEOFF:EYE;b.title=show?"Ẩn mật khẩu":"Hiện mật khẩu";b.setAttribute("aria-label",b.title);inp.focus()};
    w.append(b)});
  if(moved)act.focus()}   // di chuyển ô nhập làm mất con trỏ, trả lại
new MutationObserver(eyeify).observe(document.body,{childList:true,subtree:true});eyeify();
window.addEventListener("unhandledrejection",e=>toast("Lỗi: "+viMsg(e.reason)));
