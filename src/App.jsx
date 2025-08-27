import { useEffect, useMemo, useState } from "react";
import { auth, db, googleProvider } from "./firebase";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";

function Icon({ name, size = 16 }) {
  const props = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" };
  if (name === "eye") {
    return (<svg {...props}><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"/><circle cx="12" cy="12" r="3"/></svg>);
  }
  if (name === "edit") {
    return (<svg {...props}><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/></svg>);
  }
  if (name === "trash") {
    return (<svg {...props}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>);
  }
  return null;
}

/* -------------------- Header -------------------- */
function Header({ user, onSignOut, onAdd }) {
  return (
    <header className="navbar">
      <div className="nav-left">
        <div className="brand-mark" aria-hidden>📘</div>
        <div className="brand">
          <strong>Pineapple</strong>
          <span className="brand-sub">Your exam-ready flashcards</span>
        </div>
      </div>
      <div className="nav-right">
        {user && (
          <>
            <span className="muted">Signed in as {user.email || user.displayName}</span>
            <button className="btn secondary" onClick={onSignOut}>Sign out</button>
          </>
        )}
      </div>
    </header>
  );
}

/* -------------------- Auth -------------------- */
function AuthCard() {
  const [mode, setMode] = useState("signup");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setErr("");
    try {
      if (mode === "signin") await signInWithEmailAndPassword(auth, email, pass);
      else await createUserWithEmailAndPassword(auth, email, pass);
    } catch (e) { setErr(e.message); }
  }
  async function google() {
    setErr("");
    try { await signInWithPopup(auth, googleProvider); } catch (e) { setErr(e.message); }
  }

  return (
    <div className="container auth-wrap">
      <div className="card auth-card">
        <h2 style={{ marginTop: 0 }}>{mode === "signin" ? "Welcome back" : "Create an account"}</h2>
        <p className="muted">Use Google or Email/Password</p>
        <div className="row"><button className="btn" onClick={google}>Continue with Google</button></div>
        <form onSubmit={submit} className="form-col">
          <input className="input" type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Password (min 6 chars)" value={pass} onChange={e=>setPass(e.target.value)} required minLength={6} />
          {err && <div className="error">{err}</div>}
          <button className="btn" type="submit">{mode === "signin" ? "Sign in" : "Sign up"}</button>
        </form>
        <div className="auth-switch">
          <button className="btn secondary" onClick={()=>setMode(mode === "signin" ? "signup" : "signin")}>
            {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Modals -------------------- */
function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal centered" onClick={(e)=>e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="btn secondary" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/* -------------------- Add / Edit Forms -------------------- */
function FlashcardForm({ initial, onCancel, onSubmit, saving }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  // new: store user input as CSV; convert to array on submit
  const [categoriesCSV, setCategoriesCSV] = useState(
    Array.isArray(initial?.categories) ? initial.categories.join(", ") : (initial?.category ?? "")
  );
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const maxSummary = 300;

  function toCategories(csv) {
    const uniq = new Set(
      (csv || "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 12) // sane cap
    );
    return Array.from(uniq);
  }

  return (
    <form className="form-col" onSubmit={(e)=>{e.preventDefault(); onSubmit({
      title,
      categories: toCategories(categoriesCSV),
      summary,
      content
    });}}>
      <label className="label">Topic/Heading</label>
      <input className="input" placeholder="e.g., Indian Polity — Fundamental Rights" value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} required />

      <label className="label">Categories <span className="muted">(comma-separated)</span></label>
      <input className="input" placeholder="e.g., Government, Constitution, Polity" value={categoriesCSV} onChange={e=>setCategoriesCSV(e.target.value)} />

      <label className="label">Short Summary <span className="muted">(appears on card front)</span></label>
      <textarea className="textarea" placeholder="Short summary (1–300 chars)" value={summary} onChange={e=>setSummary(e.target.value)} rows={3} maxLength={maxSummary} required />
      <div className="right muted">{(maxSummary - summary.length)}/300 chars</div>

      <label className="label">Detailed Notes <span className="muted">(shown on flip + details)</span></label>
      <textarea className="textarea" placeholder="Multi-paragraph notes…" value={content} onChange={e=>setContent(e.target.value)} rows={8} />

      <div className="row end">
        <button className="btn secondary" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn" type="submit" disabled={saving}>{saving ? "Saving…" : (initial ? "Save Changes" : "Save Flashcard")}</button>
      </div>
    </form>
  );
}

/* -------------------- Card -------------------- */
const MAX_CARD_CHIPS = 2;

function Flashcard({ t, flipped, onFlip, onOpen, onEdit, onDelete }) {
  const cats = Array.isArray(t.categories) ? t.categories : (t.category ? [t.category] : []);
  const visibleCats = cats.slice(0, MAX_CARD_CHIPS);
  const hiddenCount = Math.max(0, cats.length - visibleCats.length);
  const shortPreview = (t.summary || "").slice(0, 160);

  return (
    <div className={`flip-card ${flipped ? "flipped" : ""}`} onClick={()=>onFlip(t.id)}>
      <div className="flip-inner">
        {/* FRONT: title + short summary + chips (with +N) */}
        <div className="flip-front card">
          {(visibleCats.length > 0 || hiddenCount > 0) && (
            <div className="chip-row">
              {visibleCats.map(c => <span key={c} className="chip">{c}</span>)}
              {hiddenCount > 0 && <span className="chip chip-muted">+{hiddenCount}</span>}
            </div>
          )}
          <h4 className="card-title">{t.title}</h4>
          <div className="summary">{shortPreview || "—"}</div>
          <span className="hint">Click to flip</span>
        </div>

        {/* BACK: FULL details + icon actions */}
        <div className="flip-back card">
          <div className="muted small">Detailed Notes</div>
          <div className="content-pane">
            {t.content || <span className="muted">No detailed content yet.</span>}
          </div>
          <div className="divider" />
          <div className="row">
            <button className="icon-btn" title="Open"
              onClick={(e)=>{e.stopPropagation(); onOpen(t);}}>
              <Icon name="eye" />
            </button>
            <button className="icon-btn" title="Edit"
              onClick={(e)=>{e.stopPropagation(); onEdit(t);}}>
              <Icon name="edit" />
            </button>
            <button className="icon-btn danger" title="Delete"
              onClick={(e)=>{e.stopPropagation(); onDelete(t.id);}}>
              <Icon name="trash" />
            </button>
          </div>
          <span className="hint">Click to flip back</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Details Modal -------------------- */
function Details({ t, onEdit, onFilterCategory }) {
  return (
    <div className="details">
      {Array.isArray(t.categories) && t.categories.length > 0 && (
        <div className="row" style={{gap:8, flexWrap:'wrap', marginBottom:8}}>
          {t.categories.map(c => (
            <button key={c} className="chip chip-clickable" onClick={()=>onFilterCategory(c)}>{c}</button>
          ))}
        </div>
      )}
      <h2 style={{ marginTop: 8 }}>{t.title}</h2>
      {t.summary && (
        <>
          <div className="muted small">Summary</div>
          <p className="details-text">{t.summary}</p>
        </>
      )}
      <div className="muted small">Detailed Notes</div>
      <div className="details-text">{t.content || <span className="muted">No detailed content yet.</span>}</div>
      <div className="divider" />
      <div className="row end">
        <button className="btn secondary" onClick={onEdit}>Edit</button>
      </div>
    </div>
  );
}

/* -------------------- Grid with search + category filter -------------------- */
function Flashcards({ user, onAddClick }) {
  const [topics, setTopics] = useState([]);
  const [filter, setFilter] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [flippedId, setFlippedId] = useState(null);
  const [active, setActive] = useState(null);    // for details modal
  const [edit, setEdit] = useState(null);        // for edit modal
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, "users", user.uid, "topics"),
      orderBy("updatedAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const arr = snap.docs.map(d => {
        const data = d.data();
        // normalize categories: support legacy 'category' string
        let categories = data.categories;
        if (!Array.isArray(categories)) {
          categories = data.category ? [data.category] : [];
        }
        return { id: d.id, ...data, categories };
      });
      setTopics(arr);
    });
    return () => unsub();
  }, [user.uid]);

  async function remove(id) { await deleteDoc(doc(db, "users", user.uid, "topics", id)); }
  function onFlip(id) { setFlippedId(prev => prev === id ? null : id); }

  // build list of all categories for the filter bar
  const allCategories = useMemo(() => {
    const s = new Set();
    topics.forEach(t => (t.categories || []).forEach(c => s.add(c)));
    return ["All", ...Array.from(s).sort((a,b)=>a.localeCompare(b))];
  }, [topics]);

  // SEARCH (title, summary, **content**, categories) + category filter
  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return topics.filter(t => {
      const inSearch = !q || [
        t.title || "",
        t.summary || "",
        t.content || "",
        ...(t.categories || [])
      ].some(x => (x + "").toLowerCase().includes(q));
      const inCat = catFilter === "All" || (t.categories || []).includes(catFilter);
      return inSearch && inCat;
    });
  }, [filter, catFilter, topics]);

  async function saveEdit(id, payload) {
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user.uid, "topics", id), {
        title: payload.title.trim(),
        categories: payload.categories,
        summary: payload.summary.trim(),
        content: payload.content.trim(),
        updatedAt: serverTimestamp(),
      });
    } finally { setSaving(false); }
  }

  return (
    <div className="container">
      <div className="toolbar">
        <input
          className="input search"
          type="search"
          placeholder="Search title, summary, content or category…"
          value={filter}
          onChange={e=>setFilter(e.target.value)}
        />

        {/* dropdown category filter */}
        <select className="select" value={catFilter} onChange={e=>setCatFilter(e.target.value)}>
          {allCategories.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <button className="btn" onClick={onAddClick}>+ Add Flashcard</button>
      </div>

      <div className="grid">
        {visible.map(t => (
          <Flashcard
            key={t.id}
            t={t}
            flipped={flippedId === t.id}
            onFlip={onFlip}
            onOpen={(topic)=>setActive(topic)}
            onEdit={(topic)=>setEdit(topic)}
            onDelete={remove}
          />
        ))}
        {visible.length === 0 && <div className="muted">No flashcards match.</div>}
      </div>

      {/* Details */}
      <Modal
        open={!!active}
        onClose={()=>setActive(null)}
        title={"Flashcard Details"}
        footer={
          <div className="row end">
            <button className="btn secondary" onClick={()=>setEdit(active)}>Edit</button>
            <button className="btn" onClick={()=>setActive(null)}>Close</button>
          </div>
        }
      >
        {active && <Details
          t={active}
          onEdit={()=>setEdit(active)}
          onFilterCategory={(c)=>{ setCatFilter(c); setActive(null); }}
        />}
      </Modal>

      {/* Edit */}
      <Modal open={!!edit} onClose={()=>setEdit(null)} title="Edit Flashcard">
        {edit && <FlashcardForm
          initial={edit}
          saving={saving}
          onCancel={()=>setEdit(null)}
          onSubmit={async (payload)=>{ await saveEdit(edit.id, payload); setEdit(null); }}
        />}
      </Modal>
    </div>
  );
}

/* -------------------- App -------------------- */
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => { setUser(u); setLoading(false); });
    return unsub;
  }, []);

  return (
    <>
      <Header user={user} onSignOut={()=>signOut(auth)} onAdd={()=>setShowAdd(true)} />
      {loading ? (
        <div className="container"><div className="card">Loading…</div></div>
      ) : !user ? (
        <AuthCard />
      ) : (
        <>
          <Flashcards user={user} onAddClick={()=>setShowAdd(true)} />
          <Modal open={showAdd} onClose={()=>setShowAdd(false)} title="Add New Flashcard">
            <FlashcardForm
              onCancel={()=>setShowAdd(false)}
              onSubmit={async (payload)=>{
                await addDoc(collection(db, "users", user.uid, "topics"), {
                  title: payload.title.trim(),
                  categories: payload.categories,
                  summary: payload.summary.trim(),
                  content: payload.content.trim(),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                setShowAdd(false);
              }}
            />
          </Modal>
        </>
      )}
    </>
  );
}
