import { Link } from 'react-router-dom';
import AfterSales from '../business/AfterSales';
import BusinessLayout from '../business/BusinessLayout';
import { currentRole } from '../business/businessHooks';

const emptyState = { busy: false, error: '', load: () => {} };

export default function ReturnStorage() {
  if (!['WAREHOUSE_STAFF', 'STAFF'].includes(currentRole())) {
    return (
      <BusinessLayout
        title="Cất hàng hoàn vào kho"
        state={emptyState}
      >
        <p role="alert">Trang này dành cho nhân viên kho được phân công cất hàng hoàn.</p>
        <Link to="/customer-returns">Theo dõi tại Nhập lại hàng hoàn</Link>
      </BusinessLayout>
    );
  }
  return <AfterSales />;
}
