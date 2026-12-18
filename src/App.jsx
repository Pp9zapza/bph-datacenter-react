import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import './App.css';
import LineConnect from './LineConnect';
import RolePages from './RolePages';

const THEME_STORAGE_KEY = "DC_ACCESS_THEME_V1";

const THAI_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatWorkPeriod = (dateStr, start, end) => {
  if (!dateStr || !start || !end) return "";
  const [year, month, day] = dateStr.split("-");
  const monthLabel = THAI_MONTHS[Number(month) - 1];
  if (!monthLabel) return "";
  // ถ้าต้องการแสดงปี พ.ศ. ให้เปลี่ยน ${year} เป็น ${Number(year) + 543}
  return `${Number(day)} ${monthLabel} ${year} (${start} - ${end} น.)`;
};

export default function App() {
  const [db, setDb] = useState({
    users: [],
    requests: [],
    visitors: [],
    equipments: [],
    approvals: [],
    access_logs: [],
    checkout_audits: [],
    media_disposal_requests: [],
    media_disposal_items: []
  });

  const [currentUser, setCurrentUser] = useState(null);
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [dashboardError, setDashboardError] = useState(null);
  const [requestSearch, setRequestSearch] = useState("");
  const [requestStatus, setRequestStatus] = useState("ALL");
  const [requestSort, setRequestSort] = useState("new");
  const [approvalSearch, setApprovalSearch] = useState("");
  const [dashboardBusy, setDashboardBusy] = useState(false);
  const [dashboardUpdated, setDashboardUpdated] = useState(null);
  const [theme, setTheme] = useState("enterprise");
  const [toastMsg, setToastMsg] = useState("");

  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerName, setRegisterName] = useState("");
  const [registerDept, setRegisterDept] = useState("");

  const [reqName, setReqName] = useState("");
  const [reqDept, setReqDept] = useState("");
  const [reqPhone, setReqPhone] = useState("");
  const [reqPurposeCategory, setReqPurposeCategory] = useState("GENERAL_SERVICE");
  const [reqVisitDate, setReqVisitDate] = useState(() => todayStr());
  const [reqStartTime, setReqStartTime] = useState("09:00");
  const [reqEndTime, setReqEndTime] = useState("17:00");
  const [reqPurposeDetail, setReqPurposeDetail] = useState("เข้าซ่อมบำรุงและเปลี่ยนพาวเวอร์ซัพพลาย Dell PowerEdge R750 พร้อมตรวจสอบสถานะระบบ");
  const [visitorsInput, setVisitorsInput] = useState([{ name: "", id: "" }]);
  const [equipmentsInput, setEquipmentsInput] = useState([{ name: "", qty: 1 }]);

  const [manualCodeInput, setManualCodeInput] = useState("");
  const [auditRequest, setAuditRequest] = useState(null);
  const [auditEquips, setAuditEquips] = useState([]);
  const [conditionalAuditCheck, setConditionalAuditCheck] = useState("PASSED");
  const [auditRemarks, setAuditRemarks] = useState("");

  const [selectedErdTable, setSelectedErdTable] = useState("users");
  const [qrModalReqId, setQrModalReqId] = useState(null);

  // ---- Media / IT equipment destruction (disposal) record form ----
  const blankDisposalForm = () => ({
    request_no: "",
    request_date: todayStr(),
    requester_name: "",
    department: "IT",
    media_cd_dvd: false,
    media_harddisk: false,
    media_flashdrive: false,
    media_tape: false,
    items: [{ item_description: "", data_classification: "", destruction_reason: "" }],
    requester_sign_name: "",
    requester_sign_date: todayStr(),
    approval_decision: "APPROVED",
    approver_name: "",
    approver_sign_date: todayStr(),
    destruction_method: "DATA_WIPE",
    destruction_method_other: "",
    result_status: "SUCCESS",
    officer_name: "",
    officer_sign_date: todayStr()
  });
  const [disposalForm, setDisposalForm] = useState(blankDisposalForm());
  const [disposalDetailId, setDisposalDetailId] = useState(null);

  const setDisposalField = (field, value) =>
    setDisposalForm((prev) => ({ ...prev, [field]: value }));

  const addDisposalItemRow = () =>
    setDisposalForm((prev) => ({
      ...prev,
      items: [...prev.items, { item_description: "", data_classification: "", destruction_reason: "" }]
    }));

  const removeDisposalItemRow = (idx) =>
    setDisposalForm((prev) => {
      if (prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((_, i) => i !== idx) };
    });

  const updateDisposalItemRow = (idx, field, val) =>
    setDisposalForm((prev) => {
      const updated = [...prev.items];
      updated[idx] = { ...updated[idx], [field]: val };
      return { ...prev, items: updated };
    });

  const resetDisposalForm = () => setDisposalForm(blankDisposalForm());

  const handleCreateDisposalRecord = async (e) => {
    e.preventDefault();
    try {
      const f = disposalForm;
      if (!f.media_cd_dvd && !f.media_harddisk && !f.media_flashdrive && !f.media_tape) {
        return alert("❌ กรุณาเลือกประเภทสื่อบันทึกข้อมูลอย่างน้อย 1 ประเภท");
      }
      const { data: newRec, error: recErr } = await supabase
        .from('media_disposal_requests')
        .insert([{
          request_no: f.request_no || null,
          request_date: f.request_date,
          requester_name: f.requester_name,
          department: f.department,
          media_cd_dvd: f.media_cd_dvd,
          media_harddisk: f.media_harddisk,
          media_flashdrive: f.media_flashdrive,
          media_tape: f.media_tape,
          requester_sign_name: f.requester_sign_name,
          requester_sign_date: f.requester_sign_date,
          approval_decision: f.approval_decision,
          approver_name: f.approver_name,
          approver_sign_date: f.approver_sign_date,
          destruction_method: f.destruction_method,
          destruction_method_other: f.destruction_method === "OTHER" ? f.destruction_method_other : null,
          result_status: f.result_status,
          officer_name: f.officer_name,
          officer_sign_date: f.officer_sign_date
        }])
        .select()
        .single();

      if (recErr) throw recErr;

      const itemRows = f.items
        .filter((it) => it.item_description.trim() !== "")
        .map((it, idx) => ({
          request_id: newRec.id,
          seq: idx + 1,
          item_description: it.item_description,
          data_classification: it.data_classification,
          destruction_reason: it.destruction_reason
        }));

      if (itemRows.length > 0) {
        await supabase.from('media_disposal_items').insert(itemRows);
      }

      await loadDatabaseFromSupabase();
      alert(`บันทึกแบบฟอร์มการทำลายสื่อบันทึกข้อมูลเรียบร้อยแล้ว! เลขที่ #MD-${newRec.id}`);
      resetDisposalForm();
    } catch (err) {
      alert("❌ ไม่สามารถบันทึกข้อมูลได้: " + err.message);
    }
  };

  const disposalDetailRecord = db.media_disposal_requests.find((r) => r.id === disposalDetailId) || null;
  const disposalDetailItems = db.media_disposal_items
    .filter((it) => it.request_id === disposalDetailId)
    .sort((a, b) => (a.seq || 0) - (b.seq || 0));

  const mediaTypeLabels = (r) => {
    const labels = [];
    if (r.media_cd_dvd) labels.push("CD/DVD");
    if (r.media_harddisk) labels.push("Harddisk");
    if (r.media_flashdrive) labels.push("Flash Drive/External Harddisk");
    if (r.media_tape) labels.push("Tape");
    return labels.join(", ") || "-";
  };

  const destructionMethodLabel = (r) => {
    switch (r.destruction_method) {
      case "CUT_SCISSORS": return "ใช้กรรไกรตัดให้ขาดออกจากกัน";
      case "SMASH_HAMMER": return "ใช้ค้อนทุบทำลายให้แตกหัก";
      case "DATA_WIPE": return "ใช้วิธีการลบข้อมูล";
      case "OTHER": return `อื่นๆ: ${r.destruction_method_other || "-"}`;
      default: return "-";
    }
  };

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));

  const chk = (checked) => (checked ? "☑" : "☐");

  const buildDisposalPrintHtml = (r, items) => {
    const itemRows = (items.length ? items : [{}, {}, {}])
      .slice(0, Math.max(items.length, 4))
      .map((it, i) => `
        <tr>
          <td class="center">${it.seq || (items.length ? i + 1 : "")}</td>
          <td>${esc(it.item_description || "")}</td>
          <td>${esc(it.data_classification || "")}</td>
          <td>${esc(it.destruction_reason || "")}</td>
        </tr>`).join("");

    return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8" />
<title>แบบฟอร์มการทำลายสื่อบันทึกข้อมูล #MD-${r.id}</title>
<style>
  @page { size: A4; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Tahoma', 'Leelawadee UI', Arial, sans-serif;
    font-size: 12.5px;
    color: #111;
    margin: 0;
  }
  .sheet { border: 1px solid #000; }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 16px;
    border-bottom: 2px solid #000;
  }
  .brand { display: flex; align-items: center; gap: 10px; }
  .brand-mark {
    width: 34px; height: 34px; border-radius: 6px;
    background: #0a4c8a;
    color: #fff; display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 18px; flex-shrink: 0;
  }
  .brand-text .name1 { font-weight: 700; font-size: 15px; line-height: 1.15; }
  .brand-text .name2 { font-size: 10px; letter-spacing: 1px; color: #333; }
  .form-title { text-align: right; font-size: 11.5px; line-height: 1.4; }
  .form-title .th { font-weight: 600; }
  .section-bar {
    background: #d9d9d9;
    font-weight: 700;
    padding: 4px 10px;
    border-top: 1px solid #000;
    border-bottom: 1px solid #000;
  }
  .pad { padding: 8px 16px; }
  .row2 { display: flex; }
  .row2 > div { flex: 1; padding: 3px 0; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 4px; }
  table.items th, table.items td {
    border: 1px solid #000; padding: 5px 7px; font-size: 12px; vertical-align: top;
  }
  table.items th { background: #f1f1f1; font-weight: 600; text-align: left; }
  table.items td.center { text-align: center; }
  .media-types { display: flex; gap: 22px; flex-wrap: wrap; margin-top: 4px; }
  .cols2 { display: flex; }
  .cols2 > div { flex: 1; padding: 10px 16px; }
  .cols2 > div + div { border-left: 1px solid #000; }
  .cols3 { display: flex; }
  .cols3 > div { flex: 1; padding: 10px 16px; }
  .cols3 > div + div { border-left: 1px solid #000; }
  .sign-block { margin-top: 26px; }
  .sign-line { text-align: center; }
  .sign-line .name { margin-top: 2px; }
  .sign-date { text-align: center; margin-top: 4px; }
  .method-list div { margin: 3px 0; }
  .footer {
    display: flex; justify-content: space-between; align-items: center;
    padding: 6px 16px; font-size: 10px; color: #333; border-top: 1px solid #000;
  }
  .print-bar {
    text-align: center; padding: 10px;
  }
  .print-bar button {
    font-size: 13px; padding: 8px 18px; cursor: pointer;
    border: 1px solid #0a4c8a; background: #0a4c8a; color: #fff; border-radius: 6px;
  }
  @media print {
    .print-bar { display: none; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="print-bar"><button onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button></div>

  <div class="sheet">
    <div class="header">
      <div class="brand">
        <div class="brand-mark">B</div>
        <div class="brand-text">
          <div class="name1">BANGKOK HOSPITAL</div>
          <div class="name1" style="font-size:13px;">PATTAYA</div>
        </div>
      </div>
      <div class="form-title">
        <div class="th">แบบฟอร์มการทำลายสื่อบันทึกข้อมูล</div>
        <div>Disposal of Media</div>
      </div>
    </div>

    <div class="section-bar">ส่วนที่ 1 สำหรับผู้ขอดำเนินการ</div>
    <div class="pad">
      <div class="row2">
        <div>เลขที่คำขอ : ${esc(r.request_no || `MD-${r.id}`)}</div>
        <div>วันที่ร้องขอ : ${esc(r.request_date || "")}</div>
      </div>
      <div class="row2">
        <div>ผู้ขอดำเนินการ : ${esc(r.requester_name || "")}</div>
        <div>หน่วยงาน : ${esc(r.department || "")}</div>
      </div>
      <div style="margin-top:6px;">ประเภทสื่อบันทึกข้อมูล :</div>
      <div class="media-types">
        <div>${chk(r.media_cd_dvd)} CD/DVD</div>
        <div>${chk(r.media_harddisk)} Harddisk</div>
        <div>${chk(r.media_flashdrive)} Flash Drive/External Harddisk</div>
        <div>${chk(r.media_tape)} Tape</div>
      </div>
      <table class="items">
        <thead>
          <tr>
            <th style="width:50px;">ลำดับ</th>
            <th>รายการสื่อบันทึกข้อมูล</th>
            <th style="width:110px;">ชั้นข้อมูล</th>
            <th style="width:160px;">สาเหตุของการทำลาย</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
    </div>

    <div class="section-bar">ส่วนที่ 2 สำหรับการอนุมัติ</div>
    <div class="cols2">
      <div>
        <div style="font-weight:600; margin-bottom:6px;">ผู้ขอดำเนินการ</div>
        <div>เพื่อโปรดพิจารณา</div>
        <div class="sign-block">
          <div class="sign-line">ลงชื่อ : ${esc(r.requester_sign_name || "")}</div>
          <div class="sign-line">( ${esc(r.requester_sign_name || "")} )</div>
          <div class="sign-date">วันที่ : ${esc(r.requester_sign_date || "")}</div>
        </div>
      </div>
      <div>
        <div style="font-weight:600; margin-bottom:6px;">ผู้อนุมัติ</div>
        <div>${chk(r.approval_decision === "APPROVED")} อนุมัติ</div>
        <div>${chk(r.approval_decision === "REJECTED")} ไม่อนุมัติ</div>
        <div class="sign-block">
          <div class="sign-line">ลงชื่อ : ${esc(r.approver_name || "")}</div>
          <div class="sign-line">( ${esc(r.approver_name || "")} )</div>
          <div class="sign-date">วันที่ : ${esc(r.approver_sign_date || "")}</div>
        </div>
      </div>
    </div>

    <div class="section-bar">ส่วนที่ 3 สำหรับเจ้าหน้าที่ที่รับผิดชอบ</div>
    <div class="cols2">
      <div>
        <div style="font-weight:600; margin-bottom:6px;">วิธีการทำลายสื่อบันทึกข้อมูล :</div>
        <div class="method-list">
          <div>${chk(r.destruction_method === "CUT_SCISSORS")} ใช้กรรไกรตัดให้ขาดออกจากกัน</div>
          <div>${chk(r.destruction_method === "SMASH_HAMMER")} ใช้ค้อนทุบทำลายให้แตกหัก</div>
          <div>${chk(r.destruction_method === "DATA_WIPE")} ใช้วิธีการลบข้อมูล</div>
          <div>${chk(r.destruction_method === "OTHER")} อื่นๆ ระบุ ${esc(r.destruction_method === "OTHER" ? (r.destruction_method_other || "") : "")}</div>
        </div>
      </div>
      <div>
        <div style="font-weight:600; margin-bottom:6px;">ผลการดำเนินการ</div>
        <div>${chk(r.result_status === "SUCCESS")} ดำเนินการสำเร็จ</div>
        <div>${chk(r.result_status === "FAILED")} ดำเนินการไม่สำเร็จ</div>
        <div class="sign-block">
          <div class="sign-line">ลงชื่อ : ${esc(r.officer_name || "")}</div>
          <div class="sign-line">( ${esc(r.officer_name || "")} )</div>
          <div class="sign-date">วันที่ : ${esc(r.officer_sign_date || "")}</div>
        </div>
      </div>
    </div>

    <div class="footer">
      <div>FM-SMO-020 Rev.0</div>
      <div>หน้า 1</div>
    </div>
  </div>
</body>
</html>`;
  };

  const handlePrintDisposal = (r) => {
    const items = db.media_disposal_items
      .filter((it) => it.request_id === r.id)
      .sort((a, b) => (a.seq || 0) - (b.seq || 0));
    const html = buildDisposalPrintHtml(r, items);
    const w = window.open("", "_blank");
    if (!w) {
      alert("❌ เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up สำหรับเว็บนี้แล้วลองอีกครั้ง");
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const showToast = (message) => {
    setToastMsg(message);
    setTimeout(() => {
      setToastMsg("");
    }, 3000);
  };

  const loadDatabaseFromSupabase = async (isActive = () => true) => {
    try {
      const [usersRes, reqsRes, visRes, eqRes, appRes, logsRes, auditsRes, mdReqRes, mdItemsRes] = await Promise.all([
        supabase.from('users').select('*'),
        supabase.from('requests').select('*'),
        supabase.from('visitors').select('*'),
        supabase.from('equipments').select('*'),
        supabase.from('approvals').select('*'),
        supabase.from('access_logs').select('*'),
        supabase.from('checkout_audits').select('*'),
        supabase.from('media_disposal_requests').select('*').order('id', { ascending: false }),
        supabase.from('media_disposal_items').select('*')
      ]);

      if (!isActive()) return;
      setDashboardError(reqsRes.error ? reqsRes.error.message : null);
      setDashboardUpdated(reqsRes.error ? null : new Date());
      setDb({
        users: usersRes.data || [],
        requests: reqsRes.data || [],
        visitors: visRes.data || [],
        equipments: eqRes.data || [],
        approvals: appRes.data || [],
        access_logs: logsRes.data || [],
        checkout_audits: auditsRes.data || [],
        media_disposal_requests: mdReqRes.data || [],
        media_disposal_items: mdItemsRes.data || []
      });
    } catch (err) {
      if (isActive()) setDashboardError(err.message || "โหลดข้อมูลไม่สำเร็จ");
      console.error("Error loading from Supabase:", err);
    }
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "enterprise";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);

    let active = true;
    let version = 0;
    const sync = async (session, ticket) => {
      if (!active || ticket !== version) return;
      if (!session) {
        setCurrentUser(null);
        setDb(prev => Object.fromEntries(Object.keys(prev).map(key => [key, []])));
        return;
      }
      const { data, error } = await supabase.from('users')
        .select('user_id,auth_user_id,email,name,department,role')
        .eq('auth_user_id', session.user.id).single();
      if (!active || ticket !== version) return;
      if (error || !data) {
        setCurrentUser(null);
        showToast('ไม่สามารถโหลดบัญชีผู้ใช้ได้');
        return;
      }
      applyUserSession(data);
      await loadDatabaseFromSupabase(() => active && ticket === version);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      const ticket = ++version;
      setTimeout(() => { void sync(session, ticket); }, 0);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const toggleAppTheme = () => {
    const nextTheme = theme === "ops" ? "enterprise" : "ops";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    try { localStorage.setItem(THEME_STORAGE_KEY, nextTheme); } catch (e) {}
  };

  const applyUserSession = (user) => {
    setCurrentUser(user);
    setReqName(user.name || "");
    setReqDept(user.department || "");
    switch (user.role) {
      case "REQUESTER": setCurrentTab("dashboard"); break;
      case "SUPERVISOR": setCurrentTab("dashboard"); break;
      case "GATEKEEPER": setCurrentTab("dashboard"); break;
      case "AUDITOR": setCurrentTab("dashboard"); break;
      default: setCurrentTab("dashboard");
    }
  };

  const switchTab = async (tabId) => {
    setCurrentTab(tabId);
    await loadDatabaseFromSupabase();
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const email = loginEmail.trim().toLowerCase();
    try {
      if (isRegisterMode) {
        const name = registerName.trim();
        const department = registerDept.trim();
        if (!name || !department) return alert('กรุณากรอกชื่อและแผนก');
        const { data, error } = await supabase.auth.signUp({
          email, password: loginPassword,
          options: { data: { name, department } }
        });
        if (error) throw error;
        if (!data.session) {
          setIsRegisterMode(false);
          showToast('กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: loginPassword });
        if (error) throw error;
      }
      setLoginPassword('');
    } catch (err) {
      alert('ไม่สามารถดำเนินการได้: ' + err.message);
    }
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return alert('ออกจากระบบไม่สำเร็จ กรุณาลองใหม่');
    setCurrentUser(null);
    setDb(prev => Object.fromEntries(Object.keys(prev).map(key => [key, []])));
    setIsRegisterMode(false);
    setLoginEmail('');
    setLoginPassword('');
    showToast('ออกจากระบบเรียบร้อยแล้ว');
  };

  const addVisitorRow = () => setVisitorsInput([...visitorsInput, { name: "", id: "" }]);
  const removeVisitorRow = (idx) => {
    if (visitorsInput.length <= 1) return;
    setVisitorsInput(visitorsInput.filter((_, i) => i !== idx));
  };
  const updateVisitorRow = (idx, field, val) => {
    const updated = [...visitorsInput];
    updated[idx][field] = val;
    setVisitorsInput(updated);
  };

  const addEquipmentRow = () => setEquipmentsInput([...equipmentsInput, { name: "", qty: 1 }]);
  const removeEquipmentRow = (idx) => {
    if (equipmentsInput.length <= 1) return;
    setEquipmentsInput(equipmentsInput.filter((_, i) => i !== idx));
  };
  const updateEquipmentRow = (idx, field, val) => {
    const updated = [...equipmentsInput];
    updated[idx][field] = val;
    setEquipmentsInput(updated);
  };

  const resetRequestForm = () => {
    setReqPhone("");
    setReqPurposeCategory("GENERAL_SERVICE");
    setReqVisitDate(todayStr());
    setReqStartTime("09:00");
    setReqEndTime("17:00");
    setReqPurposeDetail("เข้าซ่อมบำรุงและเปลี่ยนพาวเวอร์ซัพพลาย Dell PowerEdge R750 พร้อมตรวจสอบสถานะระบบ");
    setVisitorsInput([{ name: "", id: "" }]);
    setEquipmentsInput([{ name: "", qty: 1 }]);
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!reqVisitDate || !reqStartTime || !reqEndTime) {
      return alert("❌ กรุณาเลือกวันที่และช่วงเวลาขอเข้าปฏิบัติงานให้ครบถ้วน");
    }
    if (reqStartTime >= reqEndTime) {
      return alert("❌ เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น");
    }

    const formattedTimeframe = formatWorkPeriod(reqVisitDate, reqStartTime, reqEndTime);

    try {
      const { data: newReq, error: reqErr } = await supabase
        .from('requests')
        .insert([{
          requester_id: currentUser ? currentUser.user_id : 101,
          purpose: `${reqPurposeDetail} (${reqPurposeCategory})`,
          purpose_category: reqPurposeCategory,
          status: "PENDING",
          timeframe: formattedTimeframe
        }])
        .select()
        .single();

      if (reqErr) throw reqErr;
      const newReqId = newReq.request_id;

      const visitorRows = visitorsInput
        .filter(v => v.name.trim() !== "")
        .map(v => ({ request_id: newReqId, visitor_name: v.name, employee_id: v.id }));

      if (visitorRows.length > 0) {
        await supabase.from('visitors').insert(visitorRows);
      }

      const equipRows = equipmentsInput
        .filter(eq => eq.name.trim() !== "")
        .map(eq => ({
          request_id: newReqId,
          item_name: eq.name,
          quantity_in: parseInt(eq.qty) || 1,
          quantity_out: 0,
          status: "WAITING_ENTRY"
        }));

      if (equipRows.length > 0) {
        await supabase.from('equipments').insert(equipRows);
      }

      await loadDatabaseFromSupabase();
      alert(`ส่งคำร้องขออนุมัติเรียบร้อยแล้ว! รหัสคำร้องคือ #REQ-${newReqId}`);
      resetRequestForm();
      switchTab("my-requests");
    } catch (err) {
      alert("❌ ไม่สามารถส่งคำร้องได้: " + err.message);
    }
  };

  const reviewRequest = async (reqId, decision, remark) => {
    try {
      const { error } = await supabase.rpc("review_request", {
        p_request_id: reqId,
        p_decision: decision,
        p_remark: remark
      });
      if (error) throw error;
      await loadDatabaseFromSupabase();
      alert(`${decision === "APPROVED" ? "อนุมัติ" : "ปฏิเสธ"}คำร้อง #REQ-${reqId} เรียบร้อยแล้ว`);
    } catch (err) {
      alert("❌ เกิดข้อผิดพลาด: " + err.message);
    }
  };

  const approveRequest = (reqId) => reviewRequest(reqId, "APPROVED", "อนุมัติรายการเรียบร้อย");

  const rejectRequest = (reqId) => {
    const reason = prompt("ระบุเหตุผลในการไม่อนุมัติ:");
    if (reason === null) return;
    if (!reason.trim()) return alert("กรุณาระบุเหตุผล");
    return reviewRequest(reqId, "REJECTED", reason.trim());
  };

  const parseRequestId = (inputVal) => {
    if (!inputVal) return null;
    const cleanStr = String(inputVal).replace(/[^0-9]/g, "");
    return parseInt(cleanStr) || null;
  };

  const processScanInByCode = async () => {
    const reqId = parseRequestId(manualCodeInput);
    if (!reqId) return alert("โปรดป้อนรหัสคำร้อง เช่น REQ-1001 หรือ 1001");

    const req = db.requests.find(r => r.request_id === reqId);
    if (!req) return alert(`ไม่พบรหัสคำร้อง #REQ-${reqId} ในระบบ!`);
    if (req.status === "PENDING") return alert(`คำร้อง #REQ-${reqId} ยังอยู่ในสถานะรอหัวหน้าอนุมัติ`);
    if (req.status === "CHECKED_IN") return alert(`คำร้อง #REQ-${reqId} สแกนเข้าห้องไปแล้วเรียบร้อย`);

    try {
      await supabase.from('requests').update({ status: "CHECKED_IN" }).eq('request_id', reqId);
      await supabase.from('access_logs').insert([{
        request_id: reqId,
        entry_time: new Date().toLocaleTimeString("th-TH"),
        exit_time: null
      }]);
      await supabase.from('equipments').update({ status: "INSIDE_DC" }).eq('request_id', reqId);

      await loadDatabaseFromSupabase();
      setManualCodeInput("");
      alert(`สแกนรหัส #REQ-${reqId} สำเร็จ! ต้อนรับผู้ปฏิบัติงานเข้าห้อง Data Center`);
    } catch (err) {
      alert("❌ เกิดข้อผิดพลาด: " + err.message);
    }
  };

  const processScanOutByCode = () => {
    const reqId = parseRequestId(manualCodeInput);
    if (!reqId) return alert("โปรดป้อนรหัสคำร้อง เช่น REQ-1001 หรือ 1001");

    const req = db.requests.find(r => r.request_id === reqId);
    if (!req) return alert(`ไม่พบรหัสคำร้อง #REQ-${reqId} ในระบบ!`);
    if (req.status !== "CHECKED_IN") return alert(`คำร้อง #REQ-${reqId} ไม่ได้อยู่ในสถานะกำลังปฏิบัติงาน`);

    openCheckoutAuditPanel(reqId);
  };

  const openCheckoutAuditPanel = (reqId) => {
    const req = db.requests.find(r => r.request_id === reqId);
    if (!req || req.status !== "CHECKED_IN") return alert("คำร้องนี้ไม่ได้อยู่ในสถานะกำลังปฏิบัติงาน");

    const equips = db.equipments
      .filter(e => e.request_id === reqId)
      .map(e => ({
        ...e,
        qtyOut: e.quantity_in,
        auditStatus: "RETURNED_OK"
      }));

    setAuditRequest(req);
    setAuditEquips(equips);
    setConditionalAuditCheck("PASSED");
    setAuditRemarks("");
  };

  const handleSaveExitAudit = async (e) => {
    e.preventDefault();
    if (!auditRequest) return;
    const reqId = auditRequest.request_id;
    let hasDiscrepancy = false;

    try {
      for (const eq of auditEquips) {
        const qtyOut = parseInt(eq.qtyOut) || 0;
        if (qtyOut !== eq.quantity_in && eq.auditStatus !== "LEFT_INSIDE") {
          hasDiscrepancy = true;
        }
        await supabase
          .from('equipments')
          .update({ quantity_out: qtyOut, status: eq.auditStatus })
          .eq('equip_id', eq.equip_id);
      }

      if (auditRequest.purpose_category !== "GENERAL_SERVICE" && conditionalAuditCheck === "FAILED") {
        hasDiscrepancy = true;
      }

      const accessLog = db.access_logs.find(l => l.request_id === reqId && !l.exit_time);
      if (accessLog) {
        await supabase
          .from('access_logs')
          .update({ exit_time: new Date().toLocaleTimeString("th-TH") })
          .eq('log_id', accessLog.log_id);
      }

      const auditResult = hasDiscrepancy ? "DISCREPANCY_FLAGGED" : "PASSED";
      await supabase.from('checkout_audits').insert([{
        request_id: reqId,
        checker_id: currentUser ? currentUser.user_id : 103,
        audit_result: auditResult,
        remarks: auditRemarks || (hasDiscrepancy ? "พบอุปกรณ์ไม่ครบถ้วนตามรายการแจ้งเข้า" : "ตรวจสอบอุปกรณ์และเวลาออกเรียบร้อย"),
        audit_time: new Date().toLocaleString("th-TH")
      }]);

      const finalStatus = hasDiscrepancy ? "FLAGGED" : "CLOSED";
      await supabase.from('requests').update({ status: finalStatus }).eq('request_id', reqId);

      await loadDatabaseFromSupabase();
      setAuditRequest(null);

      if (hasDiscrepancy) {
        alert(`คำร้อง #REQ-${reqId} ถูกบันทึกเป็นเหตุการณ์ผิดปกติ (FLAGGED)!`);
      } else {
        alert(`การตรวจสอบเสร็จสิ้น! ปิดคำร้อง #REQ-${reqId} สมบูรณ์`);
      }
    } catch (err) {
      alert("❌ เกิดข้อผิดพลาด: " + err.message);
    }
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case "PENDING": return <span className="badge badge-pending">รอหัวหน้าอนุมัติ</span>;
      case "APPROVED": return <span className="badge badge-approved">อนุมัติแล้ว (พร้อมเข้า)</span>;
      case "REJECTED": return <span className="badge badge-rejected">ไม่อนุมัติ</span>;
      case "CHECKED_IN": return <span className="badge badge-inside">อยู่ใน Data Center</span>;
      case "CLOSED": return <span className="badge badge-closed">ปิดคำร้องเรียบร้อย</span>;
      case "FLAGGED": return <span className="badge badge-flagged">พบเหตุผิดปกติ (Flagged)</span>;
      default: return <span className="badge">{status}</span>;
    }
  };

  const getRoleBadgeClass = (role) => {
    switch (role) {
      case "REQUESTER": return "badge badge-role";
      case "SUPERVISOR": return "badge badge-pending";
      case "GATEKEEPER": return "badge badge-inside";
      case "AUDITOR": return "badge badge-flagged";
      default: return "badge badge-role";
    }
  };

  const getRoleNoticeText = (role) => {
    switch (role) {
      case "REQUESTER": return "สิทธิ์ผู้ยื่นคำร้อง (Requester Access)";
      case "SUPERVISOR": return "สิทธิ์ผู้อนุมัติ IT Supervisor";
      case "GATEKEEPER": return "สิทธิ์จุดตรวจ Data Center Gatekeeper";
      case "AUDITOR": return "สิทธิ์ผู้ตรวจสอบ Security Admin";
      default: return "Supabase Cloud Active";
    }
  };

  const pendings = db.requests.filter(r => r.status === "PENDING");
  const matchesRequest = (r, query) => {
    const user = db.users.find(u => u.user_id === r.requester_id);
    return [r.request_id, `REQ-${r.request_id}`, r.purpose, r.purpose_category, user?.name, user?.department]
      .some(value => String(value ?? "").toLowerCase().includes(query.trim().toLowerCase()));
  };
  const filteredRequests = db.requests.filter(r => (requestStatus === "ALL" || r.status === requestStatus) && matchesRequest(r, requestSearch))
    .sort((a,b) => requestSort === "new" ? Number(b.request_id)-Number(a.request_id) : Number(a.request_id)-Number(b.request_id));
  const filteredPendings = pendings.filter(r => matchesRequest(r, approvalSearch));
  const approvedOrInside = db.requests.filter(r => r.status === "APPROVED" || r.status === "CHECKED_IN");
  const insiders = db.requests.filter(r => r.status === "CHECKED_IN");
  const erdData = db[selectedErdTable.toLowerCase()] || [];

  if (["GATEKEEPER", "AUDITOR"].includes(currentUser?.role)) return <RolePages user={currentUser} logout={handleLogout} />;

  return (
    <div id="app" className="app-container">
      {toastMsg && (
        <div id="toast-notification" className="toast">
          <span id="toast-message">{toastMsg}</span>
        </div>
      )}

      {!currentUser ? (
        <section id="login-screen" className="login-container">
          <div className="glass-card login-card">
            <div className="login-header text-center">
              <div className="login-logo">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="7" rx="1.5" />
                  <rect x="3" y="14" width="18" height="7" rx="1.5" />
                  <line x1="7" y1="6.5" x2="7.01" y2="6.5" />
                  <line x1="7" y1="17.5" x2="7.01" y2="17.5" />
                  <line x1="15" y1="4.5" x2="15" y2="8.5" />
                  <line x1="13" y1="6.5" x2="17" y2="6.5" />
                  <line x1="13" y1="17.5" x2="17" y2="17.5" />
                </svg>
              </div>
              <h2>{isRegisterMode ? "สมัครสมาชิกใหม่" : "เข้าสู่ระบบ"}</h2>
              <p className="text-muted">
                {isRegisterMode
                  ? "ลงทะเบียนเพื่อขอสิทธิ์ใช้งานระบบ Data Center"
                  : "BPH DATA CENTER - ระบบตรวจสอบและจัดการการเข้าห้อง"}
              </p>
            </div>

            <form onSubmit={handleAuthSubmit} className="login-form">
              {isRegisterMode && (
                <>
                  <div className="form-group">
                    <label>ชื่อ-นามสกุล <span className="required">*</span></label>
                    <input
                      type="text"
                      placeholder="เช่น สมชาย ใจดี"
                      className="form-control"
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>แผนก / บริษัท <span className="required">*</span></label>
                    <input
                      type="text"
                      placeholder="เช่น Infrastructure Dept"
                      className="form-control"
                      value={registerDept}
                      onChange={(e) => setRegisterDept(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div className="form-group">
                <label>Email Account <span className="required">*</span></label>
                <input
                  type="email"
                  required
                  placeholder="example@dc.com"
                  className="form-control"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Password <span className="required">*</span></label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  className="form-control"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block">
                {isRegisterMode ? "ลงทะเบียน (Register)" : "เข้าสู่ระบบ (Log In)"}
              </button>
            </form>

            <div className="text-center" style={{ marginTop: 15 }}>
              <p className="text-sm">
                {isRegisterMode ? "มีบัญชีอยู่แล้ว? " : "ยังไม่มีบัญชีผู้ใช้งาน? "}
                <a
                  href="#toggle"
                  onClick={(e) => { e.preventDefault(); setIsRegisterMode(!isRegisterMode); }}
                  className="text-cyan"
                  style={{ fontWeight: 600, textDecoration: "underline" }}
                >
                  {isRegisterMode ? "เข้าสู่ระบบที่นี่" : "สมัครสมาชิกที่นี่"}
                </a>
              </p>
            </div>

            <div className="login-footer text-center" style={{ marginTop: 10 }}>
              <span className="text-sm text-muted">🟢 </span>
            </div>
          </div>
        </section>
      ) : (
        <div id="main-app-workspace" className="main-workspace-container">
          <header className="top-header">
            <div className="brand">
              <div className="brand-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="7" rx="1.5" />
                  <rect x="3" y="14" width="18" height="7" rx="1.5" />
                  <line x1="7" y1="6.5" x2="7.01" y2="6.5" />
                  <line x1="7" y1="17.5" x2="7.01" y2="17.5" />
                  <line x1="15" y1="4.5" x2="15" y2="8.5" />
                  <line x1="13" y1="6.5" x2="17" y2="6.5" />
                  <line x1="13" y1="17.5" x2="17" y2="17.5" />
                </svg>
              </div>
              <div className="brand-text">
                <h1>BPH DATA CENTER</h1>
                <span className="sub-title">Data Center Room Access & Audit Control System</span>
              </div>
            </div>

            <div className="header-actions">
              <button type="button" className="theme-toggle" onClick={toggleAppTheme} title="สลับธีม (Toggle theme)">
                <span className="switch-track"><span className="switch-thumb"></span></span>
                <span className="toggle-label">{theme === "enterprise" ? "ENT" : "OPS"}</span>
              </button>

              <div className="user-profile-header">
                <div className="user-info">
                  <span className="user-name">{currentUser.name}</span>
                  <span className="user-dept">{currentUser.department}</span>
                </div>
                <span id="headerRoleBadge" className={getRoleBadgeClass(currentUser.role)}>
                  {currentUser.role}
                </span>
                <LineConnect key={currentUser.user_id} />
                <button className="btn btn-sm btn-danger btn-logout" onClick={handleLogout}>
                  ออกจากระบบ
                </button>
              </div>
            </div>
          </header>

          <div className="main-workspace">
            <nav className="sidebar">
              <div className="nav-section-title">เมนูระบบตรวจสอบห้อง DATA CENTER</div>
              <button className={`nav-item ${currentTab === "dashboard" ? "active" : ""}`} onClick={() => switchTab("dashboard")}><span>ภาพรวมระบบ (Dashboard)</span></button>

              {["REQUESTER"].includes(currentUser.role) && (
                <button
                  className={`nav-item ${currentTab === "create-request" ? "active" : ""}`}
                  onClick={() => switchTab("create-request")}
                >
                  <span>ยื่นคำร้องขอเข้าห้อง (New Request)</span>
                </button>
              )}

              {["REQUESTER", "SUPERVISOR", "AUDITOR"].includes(currentUser.role) && (
                <button
                  className={`nav-item ${currentTab === "my-requests" ? "active" : ""}`}
                  onClick={() => switchTab("my-requests")}
                >
                  <span>
                    {currentUser.role === "REQUESTER"
                      ? "ติดตามคำร้องของฉัน (My Requests)"
                      : "ประวัติและคำร้องทั้งหมด (All Requests)"}
                  </span>
                  <span className="counter-pill">{db.requests.length}</span>
                </button>
              )}

              {["SUPERVISOR"].includes(currentUser.role) && (
                <button
                  className={`nav-item ${currentTab === "approvals" ? "active" : ""}`}
                  onClick={() => switchTab("approvals")}
                >
                  <span>ศูนย์อนุมัติและตรวจสอบ (Pending Approvals)</span>
                  <span className="counter-pill warning">{pendings.length}</span>
                </button>
              )}

              {["SUPERVISOR"].includes(currentUser.role) && (
                <button
                  className={`nav-item ${currentTab === "media-disposal" ? "active" : ""}`}
                  onClick={() => switchTab("media-disposal")}
                >
                  <span>บันทึกการทำลายสื่อบันทึกข้อมูล (Media Disposal)</span>
                  <span className="counter-pill">{db.media_disposal_requests.length}</span>
                </button>
              )}

              {["GATEKEEPER"].includes(currentUser.role) && (
                <button
                  className={`nav-item ${currentTab === "gatekeeper" ? "active" : ""}`}
                  onClick={() => switchTab("gatekeeper")}
                >
                  <span>จุดตรวจเข้า-ออก Data Center</span>
                </button>
              )}

              {["AUDITOR"].includes(currentUser.role) && (
                <>
                  <button
                    className={`nav-item ${currentTab === "audits" ? "active" : ""}`}
                    onClick={() => switchTab("audits")}
                  >
                    <span>รายงานตรวจสอบ & เหตุการณ์ผิดปกติ</span>
                  </button>
                  <button
                    className={`nav-item ${currentTab === "erd-inspector" ? "active" : ""}`}
                    onClick={() => switchTab("erd-inspector")}
                  >
                    <span>ดูโครงสร้างฐานข้อมูล (Live ERD Inspector)</span>
                  </button>
                </>
              )}

              <div className="sidebar-footer">
                <div className="system-status">
                  <span className="pulse-dot"></span>
                  <span>{getRoleNoticeText(currentUser.role)}</span>
                </div>
              </div>
            </nav>

            <main className="content-area">
              {currentTab === "dashboard" && (
                <section className="tab-content active v2-dashboard">
                  <div className="page-header v2-dash-header">
                    <div><h2>ภาพรวมระบบ Data Center</h2><p>{currentUser.role === "REQUESTER" ? "สถิติคำร้องของคุณ" : "สถิติคำร้องที่บัญชีนี้มีสิทธิ์เข้าถึง"}</p></div>
                    <button className="btn btn-primary" disabled={dashboardBusy} onClick={async () => { setDashboardBusy(true); try { await loadDatabaseFromSupabase(); } finally { setDashboardBusy(false); } }}>{dashboardBusy ? "กำลังโหลด..." : "อัปเดตข้อมูล"}</button>
                  </div>
                  {dashboardError ? <div className="glass-card v2-dash-panel" role="alert">โหลดข้อมูลคำร้องไม่สำเร็จ: {dashboardError}</div> : !dashboardUpdated ? <p>กำลังโหลดข้อมูลคำร้อง...</p> : (() => {
                    const rows = db.requests;
                    const states = [["PENDING", "รออนุมัติ", "#b7791f"], ["APPROVED", "อนุมัติแล้ว", "#15803d"], ["REJECTED", "ไม่อนุมัติ", "#dc2626"], ["CHECKED_IN", "อยู่ในพื้นที่", "#2563eb"], ["CLOSED", "เสร็จสิ้น", "#64748b"], ["FLAGGED", "ผิดปกติ", "#9333ea"]];
                    const counts = states.map(([key,label,color]) => ({key,label,color,count:rows.filter(r=>r.status===key).length}));
                    const other = rows.length-counts.reduce((a,b)=>a+b.count,0);
                    if(other) counts.push({key:"OTHER",label:"อื่น ๆ",color:"#64748b",count:other});
                    const dayKey = d => new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
                    const days = Array.from({length:7},(_,i)=>{const d=new Date(Date.now()-(6-i)*86400000);return {key:dayKey(d),label:new Intl.DateTimeFormat("th-TH",{timeZone:"Asia/Bangkok",day:"numeric",month:"short"}).format(d)};}).map(d=>({...d,count:rows.filter(r=>r.created_at && Number.isFinite(Date.parse(r.created_at)) && dayKey(new Date(r.created_at))===d.key).length}));
                    const max = Math.max(1,...days.map(d=>d.count));
                    return <>
                      <div className="v2-kpis">{[{label:"คำร้องทั้งหมด",count:rows.length,color:"#0067b8"},...counts.slice(0,3)].map(k=><div className="glass-card v2-kpi" key={k.label} style={{borderTopColor:k.color}}><span>{k.label}</span><strong>{k.count.toLocaleString("th-TH")}</strong></div>)}</div>
                      <div className="v2-dash-grid">
                        <div className="glass-card v2-dash-panel"><h3>คำร้องใหม่ 7 วันล่าสุด</h3><div className="v2-bars">{days.map(d=><div className="v2-bar-col" key={d.key}><strong>{d.count}</strong><div className="v2-bar-track"><div style={{height:`${d.count/max*100}%`}} /></div><small>{d.label}</small></div>)}</div></div>
                        <div className="glass-card v2-dash-panel"><h3>สัดส่วนสถานะคำร้อง</h3>{counts.map(k=><div className="v2-status-row" key={k.key}><div><span>{k.label}</span><strong>{k.count}</strong></div><div className="v2-status-track"><div style={{width:`${rows.length?k.count/rows.length*100:0}%`,background:k.color}}/></div></div>)}</div>
                      </div>
                      <div className="glass-card v2-dash-panel"><h3>คำร้องล่าสุด</h3>{!rows.length ? <p>ยังไม่มีคำร้อง</p> : <div className="v2-table-scroll"><table className="data-table"><thead><tr><th>เลขคำร้อง</th><th>วันที่สร้าง</th><th>สถานะ</th></tr></thead><tbody>{[...rows].sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))).slice(0,5).map(r=><tr key={r.request_id}><td>REQ-{r.request_id}</td><td>{r.created_at ? new Date(r.created_at).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"}) : "—"}</td><td>{counts.find(k=>k.key===r.status)?.label || r.status}</td></tr>)}</tbody></table></div>}</div>
                      <p className="text-muted">อัปเดตล่าสุด: {dashboardUpdated.toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})} · สถิติจากรายการที่โหลดได้ (ไม่ใช่ยอดรวมทั้งฐานข้อมูล)</p>
                    </>;
                  })()}
                </section>
              )}

              {currentTab === "create-request" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>แบบฟอร์มขอเข้าและลงทะเบียนอุปกรณ์ห้อง Data Center</h2>
                    <p>กรอกข้อมูลผู้เข้าปฏิบัติงาน รายการอุปกรณ์ที่นำเข้า และเลือกวัตถุประสงค์เพื่อยื่นตรวจสอบอนุมัติ</p>
                  </div>

                  <form onSubmit={handleCreateRequest} className="glass-card form-card">
                    <div className="form-section">
                      <h3 className="section-title">1. ข้อมูลผู้ขอเข้าปฏิบัติงาน (Requester Information)</h3>
                      <div className="form-grid cols-3">
                        <div className="form-group">
                          <label>ชื่อ-นามสกุล ผู้ยื่นคำร้อง <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            placeholder="เช่น สมชาย ใจดี"
                            value={reqName}
                            onChange={(e) => setReqName(e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>แผนก / บริษัท <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            placeholder="เช่น Infrastructure / External Vendor"
                            value={reqDept}
                            onChange={(e) => setReqDept(e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>เบอร์โทรศัพท์ติดต่อ <span className="required">*</span></label>
                          <input
                            type="tel"
                            required
                            placeholder="เช่น 081-234-5678"
                            value={reqPhone}
                            onChange={(e) => setReqPhone(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="form-section">
                      <h3 className="section-title">2. กำหนดการและวัตถุประสงค์ (Schedule & Audit Purpose)</h3>
                      <div className="form-grid cols-2">
                        <div className="form-group">
                          <label>ประเภทวัตถุประสงค์การเข้าห้อง <span className="required">*</span></label>
                          <select
                            value={reqPurposeCategory}
                            onChange={(e) => setReqPurposeCategory(e.target.value)}
                            required
                          >
                            <option value="GENERAL_SERVICE">Service ทั่วไป (เช่น ติดตั้ง Server, ลากสาย LAN, ตรวจเช็คตามรอบ)</option>
                            <option value="SENSITIVE_DATA_COPY">สำเนาข้อมูล / โอนย้ายข้อมูล (Data Backup / Migration)</option>
                            <option value="SENSITIVE_DATA_DELETE">ลบข้อมูล / รีเซ็ตอุปกรณ์ (Data Deletion / Hard Reset)</option>
                            <option value="EQUIPMENT_DEMO">นำอุปกรณ์เข้าเพื่อสาธิต / ทดสอบชั่วคราว (Demo Equipment)</option>
                            <option value="CONFISCATION_RETENTION">นำอุปกรณ์ที่มีการกักเก็บข้อมูลออก (Data Destruction / Asset Removal)</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>ช่วงเวลาขอเข้าปฏิบัติงาน <span className="required">*</span></label>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            <input
                              type="date"
                              required
                              style={{ flex: "1 1 150px", width: "auto", minWidth: 140 }}
                              value={reqVisitDate}
                              onChange={(e) => setReqVisitDate(e.target.value)}
                            />
                            <input
                              type="time"
                              required
                              style={{ flex: "1 1 110px", width: "auto", minWidth: 105 }}
                              value={reqStartTime}
                              onChange={(e) => setReqStartTime(e.target.value)}
                            />
                            <span>ถึง</span>
                            <input
                              type="time"
                              required
                              style={{ flex: "1 1 110px", width: "auto", minWidth: 105 }}
                              value={reqEndTime}
                              onChange={(e) => setReqEndTime(e.target.value)}
                            />
                          </div>
                          {reqStartTime && reqEndTime && reqStartTime >= reqEndTime ? (
                            <small style={{ display: "block", marginTop: 6, color: "#ef4444" }}>
                              เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น
                            </small>
                          ) : (
                            reqVisitDate && reqStartTime && reqEndTime && (
                              <small className="text-muted" style={{ display: "block", marginTop: 6 }}>
                                จะบันทึกเป็น: {formatWorkPeriod(reqVisitDate, reqStartTime, reqEndTime)}
                              </small>
                            )
                          )}
                        </div>
                        <div className="form-group col-span-2">
                          <label>รายละเอียดวัตถุประสงค์โดยย่อ <span className="required">*</span></label>
                          <textarea
                            rows="2"
                            required
                            value={reqPurposeDetail}
                            onChange={(e) => setReqPurposeDetail(e.target.value)}
                          />
                        </div>
                      </div>

                      {reqPurposeCategory !== "GENERAL_SERVICE" && (
                        <div className="alert-box alert-warning">
                          <div>
                            <strong>เงื่อนไขตรวจสอบพิเศษ (Special Compliance Check):</strong> คำร้องนี้จัดอยู่ในประเภทการสำเนา/ลบ/รีเซ็ต/สาธิต/ริบอุปกรณ์ เมื่อปฏิบัติงานเสร็จ เจ้าหน้าที่ IT Data Center จะทำการตรวจเช็คเงื่อนไขความปลอดภัยและบันทึกการทำลายหรือลบข้อมูลอย่างเคร่งครัดตามขั้นตอน Flowchart
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="form-section">
                      <div className="section-header-inline">
                        <h3 className="section-title">3. รายชื่อผู้เข้าปฏิบัติงาน (VISITORS)</h3>
                        <button type="button" className="btn btn-sm btn-outline" onClick={addVisitorRow}>
                          เพิ่มผู้เข้าห้อง
                        </button>
                      </div>
                      <div className="request-toolbar">
                      <label>ค้นหาคำร้องรออนุมัติ<input className="form-control" value={approvalSearch} onChange={e => setApprovalSearch(e.target.value)} placeholder="REQ-ID / วัตถุประสงค์" /></label>
                      <button className="btn btn-secondary" onClick={() => setApprovalSearch("")}>ล้างการค้นหา</button>
                    </div>
                    <p className="request-count">แสดง {filteredPendings.length} จาก {pendings.length} รายการที่รออนุมัติ</p>
                    <div className="table-responsive">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>ชื่อ-นามสกุล (Visitor Name)</th>
                              <th>เลขรหัสพนักงาน / เลขบัตรประชาชน</th>
                              <th style={{ width: 80 }}>จัดการ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visitorsInput.map((v, index) => (
                              <tr key={index}>
                                <td>
                                  <input
                                    type="text"
                                    required
                                    placeholder="ชื่อ-นามสกุล"
                                    value={v.name}
                                    onChange={(e) => updateVisitorRow(index, "name", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    required
                                    placeholder="รหัสพนักงาน/บัตรประชาชน"
                                    value={v.id}
                                    onChange={(e) => updateVisitorRow(index, "id", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-danger"
                                    onClick={() => removeVisitorRow(index)}
                                  >
                                    🗑️
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="form-section">
                      <div className="section-header-inline">
                        <h3 className="section-title">4. รายการอุปกรณ์ที่นำเข้าห้อง Data Center (EQUIPMENTS)</h3>
                        <button type="button" className="btn btn-sm btn-outline" onClick={addEquipmentRow}>
                          เพิ่มอุปกรณ์
                        </button>
                      </div>
                      <div className="table-responsive">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>ชื่ออุปกรณ์ / Serial Number (Item Name)</th>
                              <th style={{ width: 160 }}>จำนวนนำเข้า (Quantity In)</th>
                              <th style={{ width: 80 }}>จัดการ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {equipmentsInput.map((eq, index) => (
                              <tr key={index}>
                                <td>
                                  <input
                                    type="text"
                                    required
                                    placeholder="ชื่ออุปกรณ์ และ Serial Number"
                                    value={eq.name}
                                    onChange={(e) => updateEquipmentRow(index, "name", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    className="form-control"
                                    required
                                    min="1"
                                    value={eq.qty}
                                    onChange={(e) => updateEquipmentRow(index, "qty", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-danger"
                                    onClick={() => removeEquipmentRow(index)}
                                  >
                                    🗑️
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="form-actions">
                      <button type="button" className="btn btn-secondary" onClick={resetRequestForm}>
                        ยกเลิก / ล้างข้อมูล
                      </button>
                      <button type="submit" className="btn btn-primary btn-lg">
                        ส่งคำร้องขออนุมัติและตรวจสอบ (Submit Audit Request)
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {currentTab === "my-requests" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>รายการคำร้องและสถานะการตรวจสอบห้อง Data Center</h2>
                    <p>ติดตามผลอนุมัติ ดูรหัสคำร้องสำหรับแจ้งเจ้าหน้าที่จุดตรวจ และดูประวัติการเข้า-ออก</p>
                  </div>
                  <div className="glass-card">
                    <div className="table-responsive">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>ID คำร้อง</th>
                            <th>ผู้ขอ / แผนก</th>
                            <th>วัตถุประสงค์</th>
                            <th>ประเภทเงื่อนไข</th>
                            <th>สถานะการตรวจสอบ (Status)</th>
                            <th>วันที่ยื่น</th>
                            <th>การดำเนินการ / รหัส Request Code</th>
                          </tr>
                        </thead>
                        <tbody>
                          {db.requests.map((r) => {
                            const user = db.users.find((u) => u.user_id === r.requester_id);
                            return (
                              <tr key={r.request_id}>
                                <td><strong>#REQ-{r.request_id}</strong></td>
                                <td>
                                  {user ? user.name : "Unknown"}
                                  <br />
                                  <span className="text-sm">{user ? user.department : ""}</span>
                                </td>
                                <td>{r.purpose}</td>
                                <td><span className="badge badge-info">{r.purpose_category}</span></td>
                                <td>{renderStatusBadge(r.status)}</td>
                                <td>{r.created_at || "-"}</td>
                                <td>
                                  {r.status === "APPROVED" || r.status === "CHECKED_IN" ? (
                                    <button
                                      className="btn btn-sm btn-outline"
                                      onClick={() => setQrModalReqId(r.request_id)}
                                    >
                                      🔑 รหัส #REQ-{r.request_id}
                                    </button>
                                  ) : (
                                    <span className="text-sm">-</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {currentTab === "approvals" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>ศูนย์อนุมัติและตรวจสอบคำร้อง (IT Supervisor Approvals)</h2>
                    <p>ตรวจสอบรายละเอียดคำร้อง ผู้เข้าห้อง รายการอุปกรณ์ และอนุมัติ/ไม่อนุมัติการเข้าห้อง Data Center</p>
                  </div>
                  <div className="glass-card">
                    <div className="table-responsive">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>ID คำร้อง</th>
                            <th>ผู้ขอเข้า</th>
                            <th>รายละเอียดวัตถุประสงค์</th>
                            <th>จำนวนผู้เข้า</th>
                            <th>จำนวนอุปกรณ์</th>
                            <th>การประเมินเงื่อนไข</th>
                            <th>ผลการอนุมัติ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPendings.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="text-center text-sm">
                                ไม่พบคำร้องรออนุมัติที่ตรงกับการค้นหา
                              </td>
                            </tr>
                          ) : (
                            filteredPendings.map((r) => {
                              const user = db.users.find((u) => u.user_id === r.requester_id);
                              const visitors = db.visitors.filter((v) => v.request_id === r.request_id);
                              const equips = db.equipments.filter((e) => e.request_id === r.request_id);

                              return (
                                <tr key={r.request_id}>
                                  <td><strong>#REQ-{r.request_id}</strong></td>
                                  <td>{user ? user.name : ""}</td>
                                  <td>{r.purpose}</td>
                                  <td>{visitors.length} คน</td>
                                  <td>{equips.length} รายการ</td>
                                  <td>
                                    {r.purpose_category !== "GENERAL_SERVICE" ? (
                                      <span className="badge badge-pending">⚠️ มีเงื่อนไขพิเศษ</span>
                                    ) : (
                                      <span className="badge badge-approved">Service ทั่วไป</span>
                                    )}
                                  </td>
                                  <td>
                                    <div style={{ display: "flex", gap: 6 }}>
                                      <button
                                        className="btn btn-sm btn-success"
                                        onClick={() => approveRequest(r.request_id)}
                                      >
                                        อนุมัติ
                                      </button>
                                      <button
                                        className="btn btn-sm btn-danger"
                                        onClick={() => rejectRequest(r.request_id)}
                                      >
                                        ไม่อนุมัติ
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {currentTab === "media-disposal" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>แบบฟอร์มการทำลายสื่อบันทึกข้อมูล (Disposal of Media)</h2>
                    <p>บันทึกการขอ อนุมัติ และดำเนินการทำลายสื่อบันทึกข้อมูล/อุปกรณ์ IT ตามแบบฟอร์ม FM-SMO-020</p>
                  </div>

                  <form onSubmit={handleCreateDisposalRecord} className="glass-card form-card">
                    <div className="form-section">
                      <h3 className="section-title">ส่วนที่ 1: สำหรับผู้ขอดำเนินการ</h3>
                      <div className="form-grid cols-3">
                        <div className="form-group">
                          <label>เลขที่คำขอ</label>
                          <input
                            type="text"
                            placeholder="เว้นว่างให้ระบบสร้างอัตโนมัติ"
                            value={disposalForm.request_no}
                            onChange={(e) => setDisposalField("request_no", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>วันที่ร้องขอ <span className="required">*</span></label>
                          <input
                            type="date"
                            required
                            value={disposalForm.request_date}
                            onChange={(e) => setDisposalField("request_date", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>หน่วยงาน <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            value={disposalForm.department}
                            onChange={(e) => setDisposalField("department", e.target.value)}
                          />
                        </div>
                        <div className="form-group col-span-2">
                          <label>ผู้ขอดำเนินการ <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            placeholder="เช่น ชาคริต ทศโชติรัตน์"
                            value={disposalForm.requester_name}
                            onChange={(e) => setDisposalField("requester_name", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-group" style={{ marginTop: 16 }}>
                        <label>ประเภทสื่อบันทึกข้อมูล <span className="required">*</span></label>
                        <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginTop: 6 }}>
                          <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400 }}>
                            <input
                              type="checkbox"
                              checked={disposalForm.media_cd_dvd}
                              onChange={(e) => setDisposalField("media_cd_dvd", e.target.checked)}
                            />
                            CD/DVD
                          </label>
                          <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400 }}>
                            <input
                              type="checkbox"
                              checked={disposalForm.media_harddisk}
                              onChange={(e) => setDisposalField("media_harddisk", e.target.checked)}
                            />
                            Harddisk
                          </label>
                          <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400 }}>
                            <input
                              type="checkbox"
                              checked={disposalForm.media_flashdrive}
                              onChange={(e) => setDisposalField("media_flashdrive", e.target.checked)}
                            />
                            Flash Drive/External Harddisk
                          </label>
                          <label style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400 }}>
                            <input
                              type="checkbox"
                              checked={disposalForm.media_tape}
                              onChange={(e) => setDisposalField("media_tape", e.target.checked)}
                            />
                            Tape
                          </label>
                        </div>
                      </div>

                      <div className="section-header-inline" style={{ marginTop: 20 }}>
                        <h3 className="section-title" style={{ marginBottom: 0 }}>รายการสื่อบันทึกข้อมูล</h3>
                        <button type="button" className="btn btn-sm btn-outline" onClick={addDisposalItemRow}>
                          เพิ่มรายการ
                        </button>
                      </div>
                      <div className="table-responsive" style={{ marginTop: 10 }}>
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th style={{ width: 40 }}>ลำดับ</th>
                              <th>รายการสื่อบันทึกข้อมูล</th>
                              <th>ชั้นข้อมูล</th>
                              <th>สาเหตุของการทำลาย</th>
                              <th style={{ width: 60 }}>จัดการ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {disposalForm.items.map((it, index) => (
                              <tr key={index}>
                                <td>{index + 1}</td>
                                <td>
                                  <input
                                    type="text"
                                    placeholder="เช่น HDD WD 1TB S/N: WXD2A51LEDY0"
                                    value={it.item_description}
                                    onChange={(e) => updateDisposalItemRow(index, "item_description", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    placeholder="เช่น ลับ/ความลับ"
                                    value={it.data_classification}
                                    onChange={(e) => updateDisposalItemRow(index, "data_classification", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    placeholder="เช่น เสีย"
                                    value={it.destruction_reason}
                                    onChange={(e) => updateDisposalItemRow(index, "destruction_reason", e.target.value)}
                                  />
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-danger"
                                    onClick={() => removeDisposalItemRow(index)}
                                  >
                                    🗑️
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="form-section">
                      <h3 className="section-title">ส่วนที่ 2: สำหรับการอนุมัติ</h3>
                      <div className="form-grid cols-2">
                        <div className="form-group">
                          <label>ผู้ขอดำเนินการ (ลงชื่อ) <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            value={disposalForm.requester_sign_name}
                            onChange={(e) => setDisposalField("requester_sign_name", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>วันที่ลงชื่อ (ผู้ขอดำเนินการ)</label>
                          <input
                            type="date"
                            value={disposalForm.requester_sign_date}
                            onChange={(e) => setDisposalField("requester_sign_date", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>ผลการอนุมัติ <span className="required">*</span></label>
                          <select
                            value={disposalForm.approval_decision}
                            onChange={(e) => setDisposalField("approval_decision", e.target.value)}
                          >
                            <option value="APPROVED">อนุมัติ</option>
                            <option value="REJECTED">ไม่อนุมัติ</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>ผู้อนุมัติ (ลงชื่อ) <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            value={disposalForm.approver_name}
                            onChange={(e) => setDisposalField("approver_name", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>วันที่ลงชื่อ (ผู้อนุมัติ)</label>
                          <input
                            type="date"
                            value={disposalForm.approver_sign_date}
                            onChange={(e) => setDisposalField("approver_sign_date", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="form-section">
                      <h3 className="section-title">ส่วนที่ 3: สำหรับเจ้าหน้าที่ที่รับผิดชอบ</h3>
                      <div className="form-grid cols-2">
                        <div className="form-group">
                          <label>วิธีการทำลายสื่อบันทึกข้อมูล <span className="required">*</span></label>
                          <select
                            value={disposalForm.destruction_method}
                            onChange={(e) => setDisposalField("destruction_method", e.target.value)}
                          >
                            <option value="CUT_SCISSORS">ใช้กรรไกรตัดให้ขาดออกจากกัน</option>
                            <option value="SMASH_HAMMER">ใช้ค้อนทุบทำลายให้แตกหัก</option>
                            <option value="DATA_WIPE">ใช้วิธีการลบข้อมูล</option>
                            <option value="OTHER">อื่นๆ (ระบุ)</option>
                          </select>
                        </div>
                        {disposalForm.destruction_method === "OTHER" && (
                          <div className="form-group">
                            <label>ระบุวิธีการอื่นๆ <span className="required">*</span></label>
                            <input
                              type="text"
                              required
                              value={disposalForm.destruction_method_other}
                              onChange={(e) => setDisposalField("destruction_method_other", e.target.value)}
                            />
                          </div>
                        )}
                        <div className="form-group">
                          <label>ผลการดำเนินการ <span className="required">*</span></label>
                          <select
                            value={disposalForm.result_status}
                            onChange={(e) => setDisposalField("result_status", e.target.value)}
                          >
                            <option value="SUCCESS">ดำเนินการสำเร็จ</option>
                            <option value="FAILED">ดำเนินการไม่สำเร็จ</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>เจ้าหน้าที่ผู้รับผิดชอบ (ลงชื่อ) <span className="required">*</span></label>
                          <input
                            type="text"
                            required
                            value={disposalForm.officer_name}
                            onChange={(e) => setDisposalField("officer_name", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label>วันที่ลงชื่อ (เจ้าหน้าที่)</label>
                          <input
                            type="date"
                            value={disposalForm.officer_sign_date}
                            onChange={(e) => setDisposalField("officer_sign_date", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="form-actions">
                      <button type="button" className="btn btn-secondary" onClick={resetDisposalForm}>
                        ยกเลิก / ล้างข้อมูล
                      </button>
                      <button type="submit" className="btn btn-primary btn-lg">
                        บันทึกแบบฟอร์มการทำลายสื่อบันทึกข้อมูล
                      </button>
                    </div>
                  </form>

                  <div className="glass-card" style={{ marginTop: 25 }}>
                    <h3 className="card-title">ประวัติการทำลายสื่อบันทึกข้อมูล (Disposal Records)</h3>
                    <div className="table-responsive">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>เลขที่</th>
                            <th>วันที่ร้องขอ</th>
                            <th>ผู้ขอดำเนินการ</th>
                            <th>ประเภทสื่อ</th>
                            <th>ผลการอนุมัติ</th>
                            <th>ผลการดำเนินการ</th>
                            <th style={{ width: 90 }}>จัดการ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {db.media_disposal_requests.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="text-center text-sm">
                                ยังไม่มีบันทึกการทำลายสื่อบันทึกข้อมูลในระบบ
                              </td>
                            </tr>
                          ) : (
                            db.media_disposal_requests.map((r) => (
                              <tr key={r.id}>
                                <td><strong>#MD-{r.id}</strong></td>
                                <td>{r.request_date}</td>
                                <td>{r.requester_name}</td>
                                <td>{mediaTypeLabels(r)}</td>
                                <td>
                                  {r.approval_decision === "APPROVED" ? (
                                    <span className="badge badge-approved">อนุมัติ</span>
                                  ) : r.approval_decision === "REJECTED" ? (
                                    <span className="badge badge-rejected">ไม่อนุมัติ</span>
                                  ) : (
                                    <span className="badge badge-pending">รอดำเนินการ</span>
                                  )}
                                </td>
                                <td>
                                  {r.result_status === "SUCCESS" ? (
                                    <span className="badge badge-approved">สำเร็จ</span>
                                  ) : (
                                    <span className="badge badge-flagged">ไม่สำเร็จ</span>
                                  )}
                                </td>
                                <td>
                                  <div style={{ display: "flex", gap: 6 }}>
                                    <button
                                      className="btn btn-sm btn-outline"
                                      onClick={() => setDisposalDetailId(r.id)}
                                    >
                                      ดูรายละเอียด
                                    </button>
                                    <button
                                      className="btn btn-sm btn-secondary"
                                      onClick={() => handlePrintDisposal(r)}
                                    >
                                      🖨️ พิมพ์/PDF
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {currentTab === "gatekeeper" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>จุดตรวจเข้า-ออกห้อง Data Center (Gatekeeper Audit Terminal)</h2>
                    <p>ระบบลงเวลาเข้า-ออกผ่านรหัสคำร้อง (Beta Code Scanner) และตรวจนับอุปกรณ์ขาเข้า vs ขาออก</p>
                  </div>

                  <div className="grid-2-cols">
                    <div className="glass-card">
                      <h3 className="card-title text-cyan">⌨ ระบบป้อนรหัสคำร้องตรวจเข้า-ออก [Beta Entry Terminal]</h3>
                      <p className="text-sm">พิมพ์รหัสคำร้อง (เช่น REQ-1001 หรือ 1001) หรือเลือกจากรายการเพื่อจำลองการสแกนเข้า-ออก</p>
                      <div className="scanner-box">
                        <div style={{ fontSize: "2.5rem", marginBottom: 8 }}>📟</div>
                        <div className="form-group" style={{ marginTop: 10, width: "100%" }}>
                          <label>ป้อนรหัสคำร้อง (Request ID Code):</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="เช่น REQ-1001 หรือ 1001"
                            style={{ fontSize: "1.1rem", textAlign: "center", letterSpacing: 1 }}
                            value={manualCodeInput}
                            onChange={(e) => setManualCodeInput(e.target.value)}
                          />
                        </div>
                        <div className="form-group" style={{ marginTop: 10, width: "100%" }}>
                          <label>หรือเลือกคำร้องที่ผ่านการอนุมัติแล้ว:</label>
                          <select
                            className="form-control"
                            value={manualCodeInput}
                            onChange={(e) => setManualCodeInput(e.target.value)}
                          >
                            <option value="">-- เลือกจากรายการที่อนุมัติแล้ว --</option>
                            {approvedOrInside.map((r) => (
                              <option key={r.request_id} value={`REQ-${r.request_id}`}>
                                #REQ-{r.request_id} [{r.status}] - {(r.purpose || "").substring(0, 25)}...
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="scanner-btn-group">
                          <button className="btn btn-success" onClick={processScanInByCode}>
                            🟢 ตรวจสอบและเข้าห้อง (Check-In)
                          </button>
                          <button className="btn btn-danger" onClick={processScanOutByCode}>
                            🔴 ตรวจสอบและออกห้อง (Check-Out)
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="glass-card">
                      <h3 className="card-title">รายชื่อผู้กำลังปฏิบัติงานในห้อง Data Center (Currently Inside DC)</h3>
                      <div className="table-responsive">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>ID คำร้อง</th>
                              <th>ผู้ปฏิบัติงาน</th>
                              <th>เวลาเข้าห้อง</th>
                              <th>อุปกรณ์นำเข้า</th>
                              <th>การดำเนินการออก</th>
                            </tr>
                          </thead>
                          <tbody>
                            {insiders.length === 0 ? (
                              <tr>
                                <td colSpan="5" className="text-center text-sm">
                                  ขณะนี้ไม่มีบุคคลอยู่ภายในห้อง Data Center
                                </td>
                              </tr>
                            ) : (
                              insiders.map((r) => {
                                const user = db.users.find((u) => u.user_id === r.requester_id);
                                const log = db.access_logs.find((l) => l.request_id === r.request_id && !l.exit_time);
                                const equips = db.equipments.filter((e) => e.request_id === r.request_id);

                                return (
                                  <tr key={r.request_id}>
                                    <td><strong>#REQ-{r.request_id}</strong></td>
                                    <td>{user ? user.name : ""}</td>
                                    <td><span className="text-cyan">{log ? log.entry_time : "-"}</span></td>
                                    <td>{equips.length} รายการ</td>
                                    <td>
                                      <button
                                        className="btn btn-sm btn-danger"
                                        onClick={() => openCheckoutAuditPanel(r.request_id)}
                                      >
                                        ตรวจนับ & ออกห้อง
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {auditRequest && (
                    <div className="glass-card" style={{ marginTop: 25 }}>
                      <h3 className="card-title text-warning">ขั้นตอนการตรวจนับอุปกรณ์ขาออก (Exit Equipment Audit)</h3>
                      <p style={{ marginBottom: 15 }}>
                        <strong>คำร้อง #REQ-{auditRequest.request_id}:</strong> {auditRequest.purpose} | ผู้ขอ:{" "}
                        {db.users.find((u) => u.user_id === auditRequest.requester_id)?.name || "N/A"}
                      </p>
                      <form onSubmit={handleSaveExitAudit}>
                        <div className="table-responsive" style={{ marginBottom: 20 }}>
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>ชื่ออุปกรณ์ / Serial Number</th>
                                <th>จำนวนนำเข้า (Quantity In)</th>
                                <th>จำนวนนำออกจริง (Quantity Out)</th>
                                <th>สถานะอุปกรณ์ (Equipment Status)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {auditEquips.map((eq, idx) => (
                                <tr key={eq.equip_id}>
                                  <td><strong>{eq.item_name}</strong></td>
                                  <td><span className="badge badge-info">{eq.quantity_in} ชิ้น</span></td>
                                  <td>
                                    <input
                                      type="number"
                                      className="form-control"
                                      min="0"
                                      value={eq.qtyOut}
                                      onChange={(e) => {
                                        const updated = [...auditEquips];
                                        updated[idx].qtyOut = e.target.value;
                                        setAuditEquips(updated);
                                      }}
                                    />
                                  </td>
                                  <td>
                                    <select
                                      className="form-control"
                                      value={eq.auditStatus}
                                      onChange={(e) => {
                                        const updated = [...auditEquips];
                                        updated[idx].auditStatus = e.target.value;
                                        setAuditEquips(updated);
                                      }}
                                    >
                                      <option value="RETURNED_OK">ครบถ้วนสมบูรณ์ (OK)</option>
                                      <option value="DISCREPANCY">ไม่ครบถ้วน / สูญหาย</option>
                                      <option value="LEFT_INSIDE">ติดตั้งถาวรใน DC</option>
                                    </select>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {auditRequest.purpose_category !== "GENERAL_SERVICE" && (
                          <div className="alert-box alert-warning" style={{ marginBottom: 20 }}>
                            <div style={{ width: "100%" }}>
                              <h4>ตรวจสอบเงื่อนไขความปลอดภัยพิเศษ (Conditional Compliance Check)</h4>
                              <div className="form-group" style={{ marginTop: 10 }}>
                                <label>ผลการตรวจสอบการลบข้อมูล / การสำเนา / การริบอุปกรณ์ ตามเงื่อนไข:</label>
                                <select
                                  className="form-control"
                                  value={conditionalAuditCheck}
                                  onChange={(e) => setConditionalAuditCheck(e.target.value)}
                                >
                                  <option value="PASSED">ผ่านการตรวจสอบเงื่อนไขความปลอดภัยเรียบร้อย (Verified & Complied)</option>
                                  <option value="FAILED">ไม่ผ่านเงื่อนไข / พบสิ่งผิดปกติในการจัดการข้อมูล</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="form-group">
                          <label>บันทึกเพิ่มเติมของเจ้าหน้าที่ผู้ตรวจสอบ (Remarks):</label>
                          <textarea
                            rows="2"
                            className="form-control"
                            value={auditRemarks}
                            onChange={(e) => setAuditRemarks(e.target.value)}
                          />
                        </div>
                        <div className="form-actions">
                          <button type="button" className="btn btn-secondary" onClick={() => setAuditRequest(null)}>
                            ยกเลิก
                          </button>
                          <button type="submit" className="btn btn-success">
                            ยืนยันการตรวจนับและปิดคำร้อง (Complete Audit & Close Request)
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </section>
              )}

              {currentTab === "audits" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>รายงานการตรวจสอบ & รายการผิดปกติ (DC Security Audit Dashboard)</h2>
                    <p>บันทึกประวัติการตรวจนับ อุปกรณ์สูญหาย/ไม่ตรง และรายงานเหตุการณ์ผิดปกติในห้อง Data Center</p>
                  </div>
                  <div className="stats-grid">
                    <div className="stat-card border-blue">
                      <div className="stat-value">{db.requests.length}</div>
                      <div className="stat-label">คำร้องทั้งหมดในระบบ</div>
                    </div>
                    <div className="stat-card border-green">
                      <div className="stat-value">{db.requests.filter((r) => r.status === "CLOSED").length}</div>
                      <div className="stat-label">คำร้องเสร็จสิ้นสมบูรณ์</div>
                    </div>
                    <div className="stat-card border-red">
                      <div className="stat-value">{db.requests.filter((r) => r.status === "FLAGGED").length}</div>
                      <div className="stat-label">เหตุการณ์ผิดปกติ (Incidents)</div>
                    </div>
                  </div>

                  <div className="glass-card" style={{ marginTop: 20 }}>
                    <h3 className="card-title">ประวัติการตรวจนับและปิดคำร้อง (Checkout Audit Logs)</h3>
                    <div className="table-responsive">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Audit ID</th>
                            <th>ID คำร้อง</th>
                            <th>ผู้ตรวจนับ (Checker)</th>
                            <th>ผลการตรวจ (Audit Result)</th>
                            <th>บันทึกเพิ่มเติม (Remarks)</th>
                            <th>เวลาที่ตรวจนับ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {db.checkout_audits.map((a) => (
                            <tr key={a.audit_id}>
                              <td><strong>AUD-{a.audit_id}</strong></td>
                              <td>#REQ-{a.request_id}</td>
                              <td>{db.users.find((u) => u.user_id === a.checker_id)?.name || "Gatekeeper"}</td>
                              <td>
                                {a.audit_result === "PASSED" ? (
                                  <span className="badge badge-approved">PASSED</span>
                                ) : (
                                  <span className="badge badge-flagged">DISCREPANCY / FLAGGED</span>
                                )}
                              </td>
                              <td>{a.remarks}</td>
                              <td>{a.audit_time}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {currentTab === "erd-inspector" && (
                <section className="tab-content active">
                  <div className="page-header">
                    <h2>Real-time ERD Database Inspector</h2>
                    <p>แสดงโครงสร้างและข้อมูลจริงในตาราง ERD ทั้ง 7 ตารางเพื่อดูการเชื่อมโยงข้อมูลแบบเรียลไทม์</p>
                  </div>
                  <div className="erd-tabs">
                    {["users", "requests", "visitors", "equipments", "approvals", "access_logs", "checkout_audits"].map(
                      (tbl) => (
                        <button
                          key={tbl}
                          className={`erd-tab-btn ${selectedErdTable === tbl ? "active" : ""}`}
                          onClick={() => setSelectedErdTable(tbl)}
                        >
                          {tbl.toUpperCase()}
                        </button>
                      )
                    )}
                  </div>
                  <div className="glass-card erd-view-container">
                    <div className="erd-table-header">
                      <h3 className="card-title text-cyan">TABLE: {selectedErdTable.toUpperCase()}</h3>
                      <span className="badge badge-info">{erdData.length} records</span>
                    </div>
                    <div className="table-responsive">
                      <table className="data-table erd-data-table">
                        <thead>
                          <tr>
                            {erdData.length > 0 ? (
                              Object.keys(erdData[0]).map((k) => <th key={k}>{k}</th>)
                            ) : (
                              <th>Information</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {erdData.length === 0 ? (
                            <tr>
                              <td className="text-center">ไม่มีข้อมูลในตารางนี้</td>
                            </tr>
                          ) : (
                            erdData.map((row, idx) => (
                              <tr key={idx}>
                                {Object.keys(erdData[0]).map((k) => (
                                  <td key={k}>{JSON.stringify(row[k])}</td>
                                ))}
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}
            </main>
          </div>

          {qrModalReqId && (
            <div className="modal-backdrop">
              <div className="modal-card">
                <div className="modal-header">
                  <h3>รหัสคำร้องสำหรับตรวจสอบเข้าห้อง Data Center</h3>
                  <button className="modal-close" onClick={() => setQrModalReqId(null)}>
                    &times;
                  </button>
                </div>
                <div className="modal-body text-center">
                  <div
                    className="qr-display"
                    style={{ fontSize: "2rem", fontWeight: "bold", color: "#000", letterSpacing: 2 }}
                  >
                    REQ-{qrModalReqId}
                  </div>
                  <h4 style={{ marginTop: 15, color: "var(--color-cyan)" }}>คำร้อง #REQ-{qrModalReqId}</h4>
                  <p className="text-sm">แจ้งรหัสนี้แก่เจ้าหน้าที่ IT Gatekeeper เมื่อเดินทางถึงห้อง Data Center</p>
                </div>
                <div className="modal-footer">
                  <button className="btn btn-primary" onClick={() => setQrModalReqId(null)}>
                    ปิดหน้าต่าง
                  </button>
                </div>
              </div>
            </div>
          )}

          {disposalDetailRecord && (
            <div className="modal-backdrop">
              <div className="modal-card" style={{ maxWidth: 600 }}>
                <div className="modal-header">
                  <h3>รายละเอียดการทำลายสื่อบันทึกข้อมูล #MD-{disposalDetailRecord.id}</h3>
                  <button className="modal-close" onClick={() => setDisposalDetailId(null)}>
                    &times;
                  </button>
                </div>
                <div className="modal-body" style={{ textAlign: "left" }}>
                  <p><strong>เลขที่คำขอ:</strong> {disposalDetailRecord.request_no || `MD-${disposalDetailRecord.id}`}</p>
                  <p><strong>วันที่ร้องขอ:</strong> {disposalDetailRecord.request_date}</p>
                  <p><strong>ผู้ขอดำเนินการ:</strong> {disposalDetailRecord.requester_name} ({disposalDetailRecord.department})</p>
                  <p><strong>ประเภทสื่อบันทึกข้อมูล:</strong> {mediaTypeLabels(disposalDetailRecord)}</p>

                  <div className="table-responsive" style={{ margin: "12px 0" }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>ลำดับ</th>
                          <th>รายการ</th>
                          <th>ชั้นข้อมูล</th>
                          <th>สาเหตุ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {disposalDetailItems.length === 0 ? (
                          <tr><td colSpan="4" className="text-center text-sm">ไม่มีรายการ</td></tr>
                        ) : (
                          disposalDetailItems.map((it) => (
                            <tr key={it.id}>
                              <td>{it.seq}</td>
                              <td>{it.item_description}</td>
                              <td>{it.data_classification}</td>
                              <td>{it.destruction_reason}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <p><strong>ผู้ขอดำเนินการ (ลงชื่อ):</strong> {disposalDetailRecord.requester_sign_name} ({disposalDetailRecord.requester_sign_date})</p>
                  <p>
                    <strong>ผลการอนุมัติ:</strong>{" "}
                    {disposalDetailRecord.approval_decision === "APPROVED" ? "อนุมัติ" : disposalDetailRecord.approval_decision === "REJECTED" ? "ไม่อนุมัติ" : "รอดำเนินการ"}
                    {" "}โดย {disposalDetailRecord.approver_name} ({disposalDetailRecord.approver_sign_date})
                  </p>
                  <p><strong>วิธีการทำลาย:</strong> {destructionMethodLabel(disposalDetailRecord)}</p>
                  <p>
                    <strong>ผลการดำเนินการ:</strong>{" "}
                    {disposalDetailRecord.result_status === "SUCCESS" ? "ดำเนินการสำเร็จ" : "ดำเนินการไม่สำเร็จ"}
                    {" "}โดย {disposalDetailRecord.officer_name} ({disposalDetailRecord.officer_sign_date})
                  </p>
                </div>
                <div className="modal-footer" style={{ gap: 10 }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => handlePrintDisposal(disposalDetailRecord)}
                  >
                    🖨️ พิมพ์/PDF
                  </button>
                  <button className="btn btn-primary" onClick={() => setDisposalDetailId(null)}>
                    ปิดหน้าต่าง
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}