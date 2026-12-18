import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import repairService from '../../api/repairService';
import userService from '../../api/userService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import {
  getAuditDateTimeInputValue,
  parseAuditDeadlineInput,
} from '../../utils/inventoryAuditDeadline';
import { isRepairOverdue } from '../../utils/repairDeadline';
import './RepairDeadlinePanel.css';

export default function RepairDeadlinePanel({
  order,
  owner = false,
  now,
  onChanged,
  showHeading = true,
}) {
  const [reason, setReason] = useState('');
  const [action, setAction] = useState('');
  const [deadline, setDeadline] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [technicians, setTechnicians] = useState([]);
  const [techniciansError, setTechniciansError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const assignmentId = order?.repairAssignmentId;
  const pending = Boolean(order?.overdueRequestedAt);
  const overdue = isRepairOverdue(order, now);
  const unassigned = Boolean(order?.isUnassigned);
  const actionOptions = unassigned
    ? [['reassign', 'Phân công KTV']]
    : [
        ...(pending ? [['extend', 'Gia hạn']] : []),
        ['reassign', 'Giao KTV khác'],
        ['unassign', 'Hủy phân công KTV'],
        ...(pending && order.status === 'PENDING' ? [['cancel', 'Hủy đơn sửa chữa']] : []),
      ];
  const selectedAction = actionOptions.some(([value]) => value === action)
    ? action
    : actionOptions[0][0];
  const needsDeadline = owner && ['extend', 'reassign'].includes(selectedAction);
  const choosingTechnician = overdue && owner && selectedAction === 'reassign';

  useEffect(() => {
    if (!choosingTechnician) {
      return;
    }
    let active = true;
    setTechniciansError('');
    userService
      .getEveryUser()
      .then((response) => {
        if (!active) {
          return;
        }
        const users = Array.isArray(response) ? response : response?.items || [];
        setTechnicians(
          users.filter(
            (user) =>
              user.isActive !== false &&
              user.roleCode === 'REPAIR_TECHNICIAN' &&
              (unassigned || Number(user.userId) !== Number(order?.technicianId)),
          ),
        );
      })
      .catch((cause) => {
        if (active) {
          setTechniciansError(apiErrorMessage(cause, 'Không thể tải danh sách KTV.'));
        }
      });
    return () => {
      active = false;
    };
  }, [choosingTechnician, unassigned, order?.technicianId]);

  if (!assignmentId || !order.deadline) {
    return null;
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) {
      return;
    }
    const newDeadline = needsDeadline ? parseAuditDeadlineInput(deadline) : null;
    if (needsDeadline && (!newDeadline || +newDeadline <= Date.now())) {
      setError('Hạn mới phải sau thời điểm hiện tại.');
      return;
    }
    if (!owner && !reason.trim()) {
      setError('Vui lòng nhập lý do quá hạn.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (owner) {
        await repairService.resolveOverdue(assignmentId, {
          action: selectedAction,
          deadline: newDeadline?.toISOString() || null,
          technicianId: choosingTechnician ? Number(technicianId) : null,
        });
      } else {
        await repairService.requestOverdue(assignmentId, reason.trim());
      }
      setReason('');
      setAction('');
      setDeadline('');
      setTechnicianId('');
      await onChanged?.();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lưu yêu cầu xử lý quá hạn.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className={`repair-deadline-panel${overdue ? ' is-overdue' : ''}`}
      aria-label="Hạn hoàn thành đơn sửa chữa"
    >
      {showHeading && (
        <div className="repair-deadline-heading">
          <Clock3
            size={16}
            aria-hidden="true"
          />
          <strong>Hạn hoàn thành</strong>
          <time dateTime={order.deadline}>{formatDateTime(order.deadline)}</time>
          {overdue && (
            <span className="repair-deadline-tag">
              {unassigned ? 'Chưa phân công KTV' : pending ? 'Chờ Owner xử lý' : 'Quá hạn'}
            </span>
          )}
        </div>
      )}
      {overdue && pending && (
        <p className="repair-deadline-reason">
          <strong>Lý do KTV gửi</strong>
          <br />
          {order.overdueReason}
        </p>
      )}
      {overdue && !owner && !pending && (
        <form
          className="repair-deadline-form"
          onSubmit={submit}
        >
          <label>
            Lý do quá hạn
            <textarea
              required
              rows={2}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <button
            type="submit"
            disabled={saving || !reason.trim()}
          >
            Gửi lý do cho Owner
          </button>
        </form>
      )}
      {overdue && owner && (
        <form
          className="repair-deadline-form"
          onSubmit={submit}
        >
          {!unassigned && (
            <label>
              Cách xử lý
              <select
                value={selectedAction}
                onChange={(event) => {
                  setAction(event.target.value);
                  setError('');
                }}
              >
                {actionOptions.map(([value, label]) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {choosingTechnician && (
            <label>
              Kỹ thuật viên tiếp nhận
              <select
                required
                value={technicianId}
                onChange={(event) => setTechnicianId(event.target.value)}
              >
                <option value="">Chọn kỹ thuật viên</option>
                {technicians.map((user) => (
                  <option
                    key={user.userId}
                    value={user.userId}
                  >
                    {user.fullName || user.username}
                  </option>
                ))}
              </select>
            </label>
          )}
          {needsDeadline && (
            <label>
              Hạn mới (giờ Việt Nam)
              <input
                type="datetime-local"
                required
                min={getAuditDateTimeInputValue()}
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              />
            </label>
          )}
          {selectedAction === 'cancel' && <p>Các nhạc cụ chưa kết thúc sẽ được hủy khỏi đơn.</p>}
          {selectedAction === 'unassign' && (
            <p>Đơn sẽ chuyển sang chờ phân công và giữ lại tiến độ của từng nhạc cụ.</p>
          )}
          {techniciansError && choosingTechnician && <p role="alert">{techniciansError}</p>}
          <button
            type="submit"
            disabled={saving || (choosingTechnician && !technicianId)}
          >
            {{
              cancel: 'Xác nhận hủy đơn',
              unassign: 'Xác nhận hủy phân công',
              reassign: 'Xác nhận phân công',
            }[selectedAction] || 'Lưu quyết định'}
          </button>
        </form>
      )}
      {error && (
        <p
          className="repair-deadline-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </section>
  );
}
