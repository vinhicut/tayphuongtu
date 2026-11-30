import { useEffect, useRef, useState } from 'react';
import { pageRegions } from './content';
import { mainSections } from './mainSections';
import { legacyScripts } from './legacyScripts';
import './styles.css';

function HtmlRegion({ html }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function useLegacyInteractions(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    if (window.__tayPhuongTuLegacyLoaded) return undefined;

    const scripts = legacyScripts.map((source) => {
      const script = document.createElement('script');
      script.type = 'text/javascript';
      // React mounts the page inside #root, so adapt the legacy route lookup
      // that previously expected <main> to be a direct child of <body>.
      script.text = source.replace("document.querySelector('body > main')", "document.querySelector('#root main')");
      document.body.appendChild(script);
      return script;
    });

    window.__tayPhuongTuLegacyLoaded = true;
    return () => {
      scripts.forEach((script) => script.remove());
      window.__tayPhuongTuLegacyLoaded = false;
    };
  }, [enabled]);
}

function getYoutubeId(value) {
  const match = value.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  return match ? match[1] : '';
}

function repairUtf8Name(value) {
  let repaired = value || '';
  for (let attempt = 0; attempt < 2 && /[ÃÄÂ]/.test(repaired); attempt += 1) {
    try { repaired = decodeURIComponent(escape(repaired)); } catch { break; }
  }
  return repaired;
}

function UploadPage({ user }) {
  const [lessons, setLessons] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [video, setVideo] = useState(null);
  const [sourceType, setSourceType] = useState('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [message, setMessage] = useState('');
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    const loadLessons = async () => {
      try {
        const response = await fetch('/api/lessons');
        const items = response.ok ? await response.json() : [];
        if (items.length > 0) { setLessons(items); return; }
        const oldLessons = JSON.parse(localStorage.getItem('tayphuongtu_lessons') || '[]').filter((lesson) => lesson.youtubeId);
        const migrated = [];
        for (const oldLesson of oldLessons) {
          const migrationResponse = await fetch('/api/lessons', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.idToken}` },
            body: JSON.stringify({ id: oldLesson.id, title: oldLesson.title, description: oldLesson.description || '', youtubeId: oldLesson.youtubeId }),
          });
          if (migrationResponse.ok) migrated.push(await migrationResponse.json());
        }
        setLessons(migrated);
      } catch { setMessage('Không thể tải danh sách bài học từ máy chủ.'); }
    };
    loadLessons();
  }, [user.idToken]);

  const chooseVideo = (file) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setMessage('Vui lòng chọn tệp video (MP4, WebM hoặc MOV).');
      return;
    }
    setVideo(file);
    setMessage('');
  };

  const publishLesson = async (event) => {
    event.preventDefault();
    const youtubeId = getYoutubeId(youtubeUrl.trim());
    if (!title.trim() || (sourceType === 'youtube' ? !youtubeId : !video)) {
      setMessage('Hãy nhập tên bài học và chọn video trước khi đăng.');
      return;
    }
    const lesson = { title: title.trim(), description: description.trim(), youtubeId, id: editingId || `${Date.now()}-${title}` };
    const response = await fetch(editingId ? `/api/lessons/${editingId}` : '/api/lessons', {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.idToken}` },
      body: JSON.stringify(lesson),
    });
    if (!response.ok) { setMessage((await response.json().catch(() => ({}))).error || 'Không thể lưu bài học.'); return; }
    const savedLesson = await response.json();
    setLessons((items) => editingId ? items.map((item) => item.id === editingId ? savedLesson : item) : [savedLesson, ...items]);
    setTitle('');
    setDescription('');
    setVideo(null);
    setYoutubeUrl('');
    setEditingId(null);
    setMessage('Bài học đã được thêm vào danh sách bản nháp trên thiết bị này.');
  };

  const editLesson = (lesson) => {
    setEditingId(lesson.id);
    setTitle(lesson.title);
    setDescription(lesson.description || '');
    setSourceType('youtube');
    setYoutubeUrl(lesson.youtubeId ? `https://www.youtube.com/watch?v=${lesson.youtubeId}` : '');
    setMessage('Đang chỉnh sửa bài học.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null); setTitle(''); setDescription(''); setYoutubeUrl(''); setVideo(null); setMessage('');
  };

  return (
    <div className="upload-page">
      <header className="upload-topbar">
        <a className="upload-brand" href="/">☸ <span>Tây Phương Tự</span></a>
        <a className="upload-back" href="/">← Về trang chính</a>
      </header>
      <main className="upload-shell">
        <div className="upload-heading">
          <span className="tpt-eyebrow">Đạo tràng Online</span>
          <h1>Kho bài học Pháp</h1>
          <p>Tạo bài học mới và chia sẻ video tu học cùng đại chúng.</p>
        </div>
        <div className="upload-grid">
          <form className="upload-card" onSubmit={publishLesson}>
            <h2>Đăng video bài học</h2>
            <label>Tên bài học<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Nhập môn Tịnh độ" /></label>
            <label>Mô tả ngắn<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Giới thiệu nội dung bài học..." rows="4" /></label>
            <div className="source-switcher" role="tablist" aria-label="Nguồn video">
              <button type="button" className={sourceType === 'youtube' ? 'selected' : ''} onClick={() => setSourceType('youtube')}>YouTube</button>
              <button type="button" className={sourceType === 'file' ? 'selected' : ''} onClick={() => setSourceType('file')}>Tệp trên máy</button>
            </div>
            {sourceType === 'youtube' ? <label className="youtube-field">Liên kết YouTube<input value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=..." /><small>Dán link video YouTube công khai để nhúng vào bài học.</small></label> : <label className="video-dropzone">
              <input type="file" accept="video/*" onChange={(event) => chooseVideo(event.target.files[0])} />
              <span className="upload-icon">↑</span>
              <strong>{video ? video.name : 'Chọn hoặc kéo thả video vào đây'}</strong>
              <small>MP4, WebM, MOV · Tối đa tùy theo cấu hình máy chủ</small>
            </label>}
            {sourceType === 'youtube' && getYoutubeId(youtubeUrl) && <iframe className="video-preview youtube-preview" src={`https://www.youtube.com/embed/${getYoutubeId(youtubeUrl)}`} title="Xem trước video YouTube" allowFullScreen />}
            {sourceType === 'file' && video && <video className="video-preview" controls src={URL.createObjectURL(video)} />}
            <button className="upload-submit" type="submit">{editingId ? 'Lưu thay đổi' : 'Đăng bài học'}</button>
            {editingId && <button className="upload-cancel" type="button" onClick={cancelEdit}>Hủy chỉnh sửa</button>}
            <p className="upload-message" aria-live="polite">{message}</p>
          </form>
          <section className="upload-card lesson-list">
            <div className="lesson-list-heading"><h2>Bài học đã tạo</h2><span>{lessons.length}</span></div>
            {lessons.length === 0 ? <div className="empty-lessons"><span>✦</span><p>Chưa có bài học nào.<br />Video bạn đăng sẽ xuất hiện tại đây.</p></div> : lessons.map((lesson) => <article className="lesson-item" key={lesson.id}><div className="lesson-item-content"><h3>{lesson.title}</h3><p>{lesson.description || 'Chưa có mô tả.'}</p><small>{lesson.sourceType === 'youtube' ? `YouTube · ${lesson.youtubeId}` : lesson.video.name}</small>{lesson.sourceType === 'youtube' && <iframe className="lesson-video" src={`https://www.youtube.com/embed/${lesson.youtubeId}`} title={lesson.title} loading="lazy" allowFullScreen />}</div><div className="lesson-item-actions"><span>Đã thêm</span><button type="button" onClick={() => editLesson(lesson)}>Sửa</button></div></article>)}
          </section>
        </div>
      </main>
    </div>
  );
}

const ADMIN_EMAIL = 'nguyenvinhvan90@gmail.com';

function GoogleSignInButton({ onLogin, onFailure }) {
  const buttonRef = useRef(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return undefined;
    const renderGoogleButton = () => {
      if (!window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          try {
            const encodedPayload = response.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const binaryPayload = atob(encodedPayload);
            const payloadText = new TextDecoder('utf-8').decode(Uint8Array.from(binaryPayload, (character) => character.charCodeAt(0)));
            const payload = JSON.parse(payloadText);
            onLogin({
              name: repairUtf8Name(payload.name || 'Thành viên'),
              email: (payload.email || '').toLowerCase(),
              emailVerified: payload.email_verified === true,
              idToken: response.credential,
              picture: payload.picture || '',
            });
          } catch {
            onFailure('Không thể xác thực tài khoản Google. Vui lòng thử lại.');
          }
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill' });
    };
    if (window.google?.accounts?.id) renderGoogleButton();
    else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = renderGoogleButton;
      document.head.appendChild(script);
      return () => script.remove();
    }
    return undefined;
  }, [clientId, onFailure, onLogin]);

  return clientId ? <div ref={buttonRef} /> : <small>Chưa cấu hình Google Client ID (`VITE_GOOGLE_CLIENT_ID`).</small>;
}

function ManagementAccessGate() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tayphuongtu_google_user') || 'null'); } catch { return null; }
  });
  const [message, setMessage] = useState('');

  const login = (nextUser) => {
    if (nextUser.email !== ADMIN_EMAIL || !nextUser.emailVerified) {
      localStorage.removeItem('tayphuongtu_google_user');
      setUser(null);
      setMessage(`Tài khoản ${nextUser.email || 'này'} không có quyền quản lý bài viết.`);
      return;
    }
    localStorage.setItem('tayphuongtu_google_user', JSON.stringify(nextUser));
    setMessage('');
    setUser(nextUser);
  };

  if (user?.email?.toLowerCase() === ADMIN_EMAIL && user?.emailVerified === true && user?.idToken) return <UploadPage user={user} />;

  return (
    <div className="upload-page">
      <header className="upload-topbar">
        <a className="upload-brand" href="/">☸ <span>Tây Phương Tự</span></a>
        <a className="upload-back" href="/">← Về trang chính</a>
      </header>
      <main className="upload-shell">
        <section className="upload-card" style={{ maxWidth: 560, margin: '48px auto', textAlign: 'center' }}>
          <h1>Đăng nhập để quản lý bài viết</h1>
          <p>Chỉ tài khoản <strong>{ADMIN_EMAIL}</strong> được phép truy cập khu vực này.</p>
          <div className="google-login" style={{ display: 'inline-block', textAlign: 'left' }}>
            <GoogleSignInButton onLogin={login} onFailure={setMessage} />
          </div>
          {message && <p className="upload-message" role="alert">{message}</p>}
        </section>
      </main>
    </div>
  );
}

function PublicChannelPage() {
  const [lessons] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tayphuongtu_lessons') || '[]'); } catch { return []; }
  });
  const [selected, setSelected] = useState(lessons[0] || null);
  const [comments, setComments] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tayphuongtu_comments') || '[]'); } catch { return []; }
  });
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tayphuongtu_google_user') || 'null'); } catch { return null; }
  });
  const [comment, setComment] = useState('');

  const addComment = (event) => {
    event.preventDefault();
    if (!comment.trim()) return;
    const next = [{ id: Date.now(), text: comment.trim(), time: 'Vừa xong' }, ...comments];
    setComments(next);
    localStorage.setItem('tayphuongtu_comments', JSON.stringify(next));
    setComment('');
  };

  return (
    <div className="channel-page">
      <header className="channel-topbar"><a className="channel-logo" href="/">☸ <span>Tây Phương Tự</span></a><div className="channel-search">Tìm kiếm bài học, pháp thoại...</div><a className="channel-manage" href="/quan-ly-bai-viet">Quản lý bài viết</a></header>
      <div className="channel-cover"><div className="channel-cover-pattern" /><div className="channel-profile"><div className="channel-avatar">☸</div><div><h1>Đạo tràng Tây Phương Tự</h1><p>@tayphuongtu · Không gian học Pháp và thực hành Online</p></div><a className="channel-follow" href="/quan-ly-bai-viet">Thêm bài học</a></div></div>
      <main className="channel-content">
        <section className="channel-main">
          {selected ? <><div className="channel-player"><iframe src={`https://www.youtube.com/embed/${selected.youtubeId}`} title={selected.title} allowFullScreen /></div><h2>{selected.title}</h2><p className="channel-meta">Đạo tràng Tây Phương Tự · Video bài học</p><p className="channel-description">{selected.description || 'Cùng nhau học Pháp, thực hành chánh niệm và nuôi dưỡng đời sống tỉnh thức.'}</p></> : <div className="channel-empty"><span>✦</span><h2>Chưa có bài học</h2><p>Các video bài học sẽ được hiển thị tại đây.</p><a className="channel-follow" href="/quan-ly-bai-viet">Đăng bài học đầu tiên</a></div>}
          <section className="comments"><h2>{comments.length} bình luận</h2><form onSubmit={addComment} className="comment-form"><div className="comment-avatar">T</div><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Viết bình luận..." /><button type="submit">Đăng</button></form>{comments.map((item) => <article className="comment" key={item.id}><div className="comment-avatar">T</div><div><strong>Thành viên đạo tràng</strong><small>{item.time}</small><p>{item.text}</p></div></article>)}</section>
        </section>
        <aside className="channel-sidebar"><h2>Bài học mới nhất</h2>{lessons.length === 0 ? <p className="sidebar-empty">Chưa có video nào.</p> : lessons.map((lesson) => <button className={`video-card ${selected?.id === lesson.id ? 'active' : ''}`} key={lesson.id} onClick={() => setSelected(lesson)}><img src={`https://i.ytimg.com/vi/${lesson.youtubeId}/mqdefault.jpg`} alt="" /><span><strong>{lesson.title}</strong><small>Đạo tràng Tây Phương Tự</small></span></button>)}</aside>
      </main>
    </div>
  );
}

function LessonOnlyPage() {
  const [lessons] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tayphuongtu_lessons') || '[]'); } catch { return []; }
  });

  return (
    <div className="lesson-only-page">
      <main className="lesson-only-shell">
        <h1>Bài học Tây Phương Tự</h1>
        {lessons.length === 0 ? <div className="lesson-only-empty">Chưa có bài học nào được đăng.</div> : <div className="lesson-only-grid">{lessons.map((lesson) => <article className="lesson-only-card" key={lesson.id}><iframe src={`https://www.youtube.com/embed/${lesson.youtubeId}`} title={lesson.title} loading="lazy" allowFullScreen /><div className="lesson-only-info"><h2>{lesson.title}</h2><p>{lesson.description || 'Bài học tu học tại Đạo tràng Tây Phương Tự.'}</p></div></article>)}</div>}
      </main>
    </div>
  );
}

function GoogleCommentGate({ user, onLogin, onLogout }) {
  const buttonRef = useRef(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (user || !clientId) return undefined;
    const renderGoogleButton = () => {
      if (!window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          try {
            const encodedPayload = response.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const binaryPayload = atob(encodedPayload);
            const payloadText = new TextDecoder('utf-8').decode(Uint8Array.from(binaryPayload, (character) => character.charCodeAt(0)));
            const payload = JSON.parse(payloadText);
            const nextUser = { name: repairUtf8Name(payload.name || 'Thành viên'), email: (payload.email || '').toLowerCase(), emailVerified: payload.email_verified === true, idToken: response.credential, picture: payload.picture || '' };
            localStorage.setItem('tayphuongtu_google_user', JSON.stringify(nextUser));
            onLogin(nextUser);
          } catch { onLogin(null); }
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'pill' });
    };
    if (window.google?.accounts?.id) renderGoogleButton();
    else {
      const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.defer = true;
      script.onload = renderGoogleButton; document.head.appendChild(script);
      return () => script.remove();
    }
    return undefined;
  }, [clientId, onLogin, user]);

  if (user) return <div className="google-user"><span>{user.picture ? <img src={user.picture} alt="" /> : 'T'}</span><strong>{user.name}</strong><button type="button" onClick={onLogout}>Đăng xuất</button></div>;
  return <div className="google-login"><p>Đăng nhập Google để tham gia bình luận</p>{clientId ? <div ref={buttonRef} /> : <small>Chưa cấu hình Google Client ID (`VITE_GOOGLE_CLIENT_ID`).</small>}</div>;
}

function WatchLessonPage() {
  const [lessons, setLessons] = useState([]);
  const [selected, setSelected] = useState(lessons[0] || null);
  const [comments, setComments] = useState([]);
  const [user, setUser] = useState(() => {
    try {
      const savedUser = JSON.parse(localStorage.getItem('tayphuongtu_google_user') || 'null');
      if (!savedUser?.idToken) { localStorage.removeItem('tayphuongtu_google_user'); return null; }
      const name = repairUtf8Name(savedUser.name);
      if (/[ÃÄÂá»]/.test(name)) { localStorage.removeItem('tayphuongtu_google_user'); return null; }
      return { ...savedUser, name };
    } catch { return null; }
  });
  const [comment, setComment] = useState('');
  useEffect(() => {
    const loadComments = async () => {
      try {
        const response = await fetch('/api/comments');
        const items = response.ok ? await response.json() : [];
        if (items.length > 0 || !user?.idToken) { setComments(items); return; }
        const oldComments = JSON.parse(localStorage.getItem('tayphuongtu_comments') || '[]').filter((item) => item.text);
        const migrated = [];
        for (const oldComment of oldComments) {
          const migrationResponse = await fetch('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.idToken}` }, body: JSON.stringify({ text: oldComment.text }) });
          if (migrationResponse.ok) migrated.push(await migrationResponse.json());
        }
        setComments(migrated);
      } catch { setComments([]); }
    };
    loadComments();
  }, [user?.idToken]);
  useEffect(() => {
    fetch('/api/lessons').then((response) => response.ok ? response.json() : []).then((items) => {
      setLessons(items);
      setSelected(items[0] || null);
    }).catch(() => {});
  }, []);
  const addComment = async (event) => {
    event.preventDefault();
    if (!user?.idToken || !comment.trim()) return;
    const response = await fetch('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.idToken}` }, body: JSON.stringify({ text: comment.trim() }) });
    if (!response.ok) return;
    const savedComment = await response.json();
    setComments((items) => [savedComment, ...items]);
    setComment('');
  };
  const logout = () => { localStorage.removeItem('tayphuongtu_google_user'); setUser(null); };
  return <div className="watch-page">
    <header className="watch-bar"><a href="/" className="watch-logo">☸ <span>Tây Phương Tự</span></a><a href="/quan-ly-bai-viet" className="watch-manage">Quản lý bài viết</a></header>
    <main className="watch-layout">
      <section className="watch-primary">
        {selected ? <><div className="watch-player"><iframe src={`https://www.youtube.com/embed/${selected.youtubeId}`} title={selected.title} allowFullScreen /></div><h1>{selected.title}</h1><div className="watch-meta">Đạo tràng Tây Phương Tự · Bài học Pháp</div><p className="watch-description">{selected.description || 'Bài học tu học tại Đạo tràng Tây Phương Tự.'}</p><section className="watch-comments"><h2>{comments.length} bình luận</h2><GoogleCommentGate user={user} onLogin={setUser} onLogout={logout} />{user && <form onSubmit={addComment} className="watch-comment-form"><div className="watch-comment-avatar">T</div><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Thêm bình luận..." /><button type="submit">Đăng</button></form>}{comments.map((item) => <article className="watch-comment" key={item.id}><div className="watch-comment-avatar">{item.picture ? <img src={item.picture} alt="" /> : 'T'}</div><div><strong>{item.author || 'Thành viên đạo tràng'}</strong><p>{item.text}</p></div></article>)}</section></> : <div className="watch-empty"><h1>Chưa có bài học</h1><p>Hãy thêm video YouTube tại trang quản lý bài viết.</p><a href="/quan-ly-bai-viet">Mở quản lý bài viết</a></div>}
      </section>
      <aside className="watch-related"><div className="watch-chips"><span>Tất cả</span><span>Mới nhất</span><span>Pháp thoại</span></div>{lessons.map((lesson) => <button className={`watch-card ${selected?.id === lesson.id ? 'active' : ''}`} key={lesson.id} onClick={() => setSelected(lesson)}><img src={`https://i.ytimg.com/vi/${lesson.youtubeId}/mqdefault.jpg`} alt="" /><span><strong>{lesson.title}</strong><small>Đạo tràng Tây Phương Tự</small></span></button>)}</aside>
    </main>
  </div>;
}

function HeaderSection() {
  const headerHtml = pageRegions.header.replace(
    '<a href="#vuon-tue-giac">Vườn Tuệ Giác</a>',
    '<a href="#vuon-tue-giac">Vườn Tuệ Giác</a><a href="/dao-trang-tay-phuong-tu">Đạo tràng Tây Phương Tự</a>',
  );

  return <HtmlRegion html={headerHtml} />;
}

function PhapMonSection() {
  return <HtmlRegion html={mainSections['phap-mon']} />;
}

function KhamPhaSection() {
  return <HtmlRegion html={mainSections['kham-pha']} />;
}

function TamBaoSection() {
  return <HtmlRegion html={mainSections['tro-ve-tam-bao']} />;
}

function ThucHanhSection() {
  return <HtmlRegion html={mainSections['thuc-hanh']} />;
}

function KhoaTuOnlineSection() {
  return <HtmlRegion html={mainSections['khoa-tu-online']} />;
}

function CungThoSection() {
  return <HtmlRegion html={mainSections['dien-tho']} />;
}

function HanhThienSection() {
  return <HtmlRegion html={mainSections['hanh-thien']} />;
}

function VuonTueGiacSection() {
  return <HtmlRegion html={mainSections['vuon-tue-giac']} />;
}

function DongHanhSection() {
  return <HtmlRegion html={mainSections['dong-hanh-tay-phuong-tu']} />;
}

function PhapMonGroup() {
  return <PhapMonSection />;
}

function HocPhapGroup() {
  return (
    <>
      <KhamPhaSection />
      <TamBaoSection />
    </>
  );
}

function KhongGianTuTapGroup() {
  return (
    <>
      <ThucHanhSection />
      <KhoaTuOnlineSection />
    </>
  );
}

function CungThoGroup() {
  return <CungThoSection />;
}

function VuonTueGiacGroup() {
  return (
    <>
      <HanhThienSection />
      <VuonTueGiacSection />
    </>
  );
}

function DongHanhGroup() {
  return <DongHanhSection />;
}

function MainSections() {
  return (
    <main>
      <PhapMonGroup />
      <HocPhapGroup />
      <KhongGianTuTapGroup />
      <CungThoGroup />
      <VuonTueGiacGroup />
      <DongHanhGroup />
    </main>
  );
}

function IntroductionSection() {
  return <HtmlRegion html={pageRegions.intro} />;
}

function SupportDialog() {
  return <HtmlRegion html={pageRegions.dialog} />;
}

function FooterSection() {
  return <HtmlRegion html={pageRegions.footer} />;
}

function GlobalModal() {
  return <HtmlRegion html={pageRegions.modal} />;
}

export default function App() {
  const [route, setRoute] = useState(() => window.location.pathname);

  useEffect(() => {
    const onHashChange = () => setRoute(window.location.pathname);
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  const isUploadPage = route === '/quan-ly-bai-viet' || window.location.hash === '#dao-trang-tay-phuong-tu';
  const isChannelPage = route === '/dao-trang-tay-phuong-tu';
  useLegacyInteractions(!isUploadPage && !isChannelPage);

  if (isChannelPage) return <WatchLessonPage />;
  if (isUploadPage) return <ManagementAccessGate />;

  return (
    <>
      <HeaderSection />
      <MainSections />
      <IntroductionSection />
      <SupportDialog />
      <FooterSection />
      <GlobalModal />
    </>
  );
}
