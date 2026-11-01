import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import './App.css';

const SESSION_KEY = "DC_ACCESS_CURRENT_USER_V2";
const THEME_STORAGE_KEY = "DC_ACCESS_THEME_V1";

export default function App() {
  const [db, setDb] = useState({
    users: [],
    requests: [],
    visitors: [],
    equipments: [],
    approvals: [],
    access_logs: [],
    checkout_audits: []
  });

  const [currentUser, setCurrentUser] = useState(null);
  const [currentTab, setCurrentTab] = useState("create-request");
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
  const [reqTimeframe, setReqTimeframe] = useState("23 ก.ค. 2026 (09:00 - 17:00 น.)");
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

  const showToast = (message) => {
    setToastMsg(message);
    setTimeout(() => {
      setToastMsg("");
    }, 3000);
  };

  const loadDatabaseFromSupabase = async () => {
    try {
      const [usersRes, reqsRes, visRes, eqRes, appRes, logsRes, auditsRes] = await Promise.all([
        supabase.from('users').select('*'),
        supabase.from('requests').select('*'),
        supabase.from('visitors').select('*'),
        supabase.from('equipments').select('*'),
        supabase.from('approvals').select('*'),
        supabase.from('access_logs').select('*'),
        supabase.from('checkout_audits').select('*')
      ]);

      setDb({
        users: usersRes.data || [],
        requests: reqsRes.data || [],
        visitors: visRes.data || [],
        equipments: eqRes.data || [],
        approvals: appRes.data || [],
        access_logs: logsRes.data || [],
        checkout_audits: auditsRes.data || []
      });
    } catch (err) {
      console.error("Error loading from Supabase:", err);
    }
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "enterprise";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);

    loadDatabaseFromSupabase();

    try {
      const savedUser = sessionStorage.getItem(SESSION_KEY);
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);
        applyUserSession(parsedUser);
      }
    } catch (e) {}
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
      case "REQUESTER": setCurrentTab("create-request"); break;
      case "SUPERVISOR": setCurrentTab("approvals"); break;
      case "GATEKEEPER": setCurrentTab("gatekeeper"); break;
      case "AUDITOR": setCurrentTab("audits"); break;
      default: setCurrentTab("create-request");
    }
  };

  const switchTab = async (tabId) => {
    setCurrentTab(tabId);
    await loadDatabaseFromSupabase();
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const email = loginEmail.trim().toLowerCase();
    const pass = loginPassword;

    if (isRegisterMode) {
      const name = registerName.trim();
      const dept = registerDept.trim();
      if (!name || !dept) return alert("❌ กรุณากรอกชื่อและแผนก/บริษัทให้ครบถ้วน");

      try {
        const { data: existingUser } = await supabase
          .from('users')
          .select('*')
          .eq('email', email)
          .maybeSingle();

        if (existingUser) {
          return alert("❌ อีเมลนี้ถูกใช้งานในระบบแล้ว โปรดใช้อีเมลอื่นหรือเข้าสู่ระบบ");
        }

        const { data: newUser, error: insertError } = await supabase
          .from('users')
          .insert([{ email, password: pass, name, department: dept, role: "REQUESTER" }])
          .select()
          .single();

        if (insertError) throw insertError;

        await loadDatabaseFromSupabase();
        showToast("🎉 สมัครสมาชิกสำเร็จ! กำลังเข้าสู่ระบบ...");
        try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(newUser)); } catch (e) {}
        applyUserSession(newUser);
      } catch (err) {
        alert("❌ เกิดข้อผิดพลาดในการสมัครสมาชิก: " + err.message);
      }
    } else {
      try {
        const { data: foundUser, error } = await supabase
          .from('users')
          .select('*')
          .eq('email', email)
          .eq('password', pass)
          .maybeSingle();

        if (error) throw error;

        if (foundUser) {
          try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(foundUser)); } catch (e) {}
          applyUserSession(foundUser);
          showToast(`🔓 ยินดีต้อนรับคุณ ${foundUser.name} (${foundUser.role})`);
        } else {
          alert("❌ อีเมลหรือรหัสผ่านไม่ถูกต้อง!");
        }
      } catch (err) {
        alert("❌ ไม่สามารถเชื่อมต่อฐานข้อมูลได้: " + err.message);
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsRegisterMode(false);
    setLoginEmail("");
    setLoginPassword("");
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    showToast("ออกจากระบบเรียบร้อยแล้ว");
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
    setReqTimeframe("23 ก.ค. 2026 (09:00 - 17:00 น.)");
    setReqPurposeDetail("เข้าซ่อมบำรุงและเปลี่ยนพาวเวอร์ซัพพลาย Dell PowerEdge R750 พร้อมตรวจสอบสถานะระบบ");
    setVisitorsInput([{ name: "", id: "" }]);
    setEquipmentsInput([{ name: "", qty: 1 }]);
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    try {
      const { data: newReq, error: reqErr } = await supabase
        .from('requests')
        .insert([{
          requester_id: currentUser ? currentUser.user_id : 101,
          purpose: `${reqPurposeDetail} (${reqPurposeCategory})`,
          purpose_category: reqPurposeCategory,
          status: "PENDING",
          timeframe: reqTimeframe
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

  const approveRequest = async (reqId) => {
    try {
      await supabase.from('requests').update({ status: "APPROVED" }).eq('request_id', reqId);
      await supabase.from('approvals').insert([{
        request_id: reqId,
        approver_id: currentUser ? currentUser.user_id : 102,
        role_type: "IT Supervisor",
        decision: "APPROVED",
        remark: "อนุมัติรายการเรียบร้อย"
      }]);

      await loadDatabaseFromSupabase();
      alert(`อนุมัติคำร้อง #REQ-${reqId} เรียบร้อยแล้ว!`);
    } catch (err) {
      alert("❌ เกิดข้อผิดพลาด: " + err.message);
    }
  };

  const rejectRequest = async (reqId) => {
    const reason = prompt("ระบุเหตุผลในการไม่อนุมัติ:") || "ไม่อนุมัติเนื่องจากข้อมูลไม่ครบถ้วน";
    try {
      await supabase.from('requests').update({ status: "REJECTED" }).eq('request_id', reqId);
      await supabase.from('approvals').insert([{
        request_id: reqId,
        approver_id: currentUser ? currentUser.user_id : 102,
        role_type: "IT Supervisor",
        decision: "REJECTED",
        remark: reason
      }]);

      await loadDatabaseFromSupabase();
      alert(`ปฏิเสธคำร้อง #REQ-${reqId} เรียบร้อยแล้ว`);
    } catch (err) {
      alert("❌ เกิดข้อผิดพลาด: " + err.message);
    }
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
  const approvedOrInside = db.requests.filter(r => r.status === "APPROVED" || r.status === "CHECKED_IN");
  const insiders = db.requests.filter(r => r.status === "CHECKED_IN");
  const erdData = db[selectedErdTable.toLowerCase()] || [];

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
              <span className="text-sm text-muted">🟢 Supabase Cloud Database Connected</span>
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
                <button className="btn btn-sm btn-danger btn-logout" onClick={handleLogout}>
                  ออกจากระบบ
                </button>
              </div>
            </div>
          </header>

          <div className="main-workspace">
            <nav className="sidebar">
              <div className="nav-section-title">เมนูระบบตรวจสอบห้อง DATA CENTER</div>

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
                          <input
                            type="text"
                            required
                            value={reqTimeframe}
                            onChange={(e) => setReqTimeframe(e.target.value)}
                          />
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
                          {pendings.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="text-center text-sm">
                                ไม่มีรายการคำร้องที่รอการอนุมัติในขณะนี้
                              </td>
                            </tr>
                          ) : (
                            pendings.map((r) => {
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
        </div>
      )}
    </div>
  );
}