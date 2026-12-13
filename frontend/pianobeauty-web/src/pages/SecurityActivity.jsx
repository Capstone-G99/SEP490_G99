import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import Sidebar from '../components/sidebar/Sidebar';
import { Header } from '../components/header/Header';
import './admin/PersonnelManagement.css';
import './SecurityActivity.css';

export default function SecurityActivity() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    axiosClient.get('/api/v1/auth/activity', { deduplicate: false })
      .then(({ data }) => { if (active) setItems(data); })
      .catch(() => { if (active) setError('Không thể tải nhật ký bảo mật.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <div className="personnel-layout"><Sidebar /><main className="personnel-main"><Header />
    <section className="security-activity-page"><div className="security-activity-card"><h1>Nhật ký bảo mật của tôi</h1>
      <p>100 sự kiện gần nhất của tài khoản hiện tại.</p><Link to="/profile-management">Hồ sơ của tôi</Link>
      {error && <p role="alert">{error}</p>}{loading ? <p>Đang tải…</p> : <div className="security-activity-table"><table>
        <thead><tr><th>Người thực hiện</th><th>Sự kiện và kết quả</th><th>Thời gian</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}><td>{item.actorId}</td><td>{item.action}</td><td>{new Date(item.occurredAt).toLocaleString('vi-VN')}</td></tr>)}</tbody>
      </table></div>}{!loading && !error && items.length === 0 && <p>Chưa có sự kiện.</p>}
    </div></section></main></div>;
}
