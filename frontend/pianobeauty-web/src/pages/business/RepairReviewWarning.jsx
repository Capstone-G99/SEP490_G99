import { useEffect, useState } from 'react';
import { businessGet, businessError, money } from '../../api/businessService';
import { getRepairDisplayStatus } from '../../utils/repairDisplayStatus';

export default function RepairReviewWarning({ order }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    businessGet(`business-inventory/repairs/${order.repairOrderId}/review`)
      .then((data) => {
        if (active) {
          setReview(data);
          setError('');
        }
      })
      .catch((cause) => {
        if (active) {
          setError(businessError(cause));
        }
      });
    return () => {
      active = false;
    };
  }, [order.repairOrderId, order.updatedAt]);
  if (!error && !review?.costWarning) {
    return null;
  }
  return (
    <section>
      {error && <p role="alert">{error}</p>}
      {review?.costWarning && (
        <p className="business-warning">
          Chi phí sửa ước tính {money(review.estimatedCost)} vượt giá bán {money(review.sellingPrice)}.
          {getRepairDisplayStatus(order) !== 'REPORT_SUBMITTED' &&
            ' Owner cần xem xét trước khi duyệt.'}
        </p>
      )}
    </section>
  );
}
