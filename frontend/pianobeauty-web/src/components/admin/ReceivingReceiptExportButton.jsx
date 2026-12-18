import { useState } from 'react';
import { Download } from 'lucide-react';
import { apiErrorMessage } from '../../api/apiError';

export default function ReceivingReceiptExportButton({
  receipt,
  onError,
  className = 'sbm-btn sbm-btn-outline',
}) {
  const [exporting, setExporting] = useState(false);
  if (receipt?.status !== 'Completed') {
    return null;
  }

  const handleExport = async () => {
    setExporting(true);
    try {
      const { exportReceivingReceiptExcel } = await import('../../services/receivingReceiptExcel');
      await exportReceivingReceiptExcel(receipt);
    } catch (error) {
      onError(apiErrorMessage(error, 'Không thể xuất Excel phiếu nhập kho.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <button
      type="button"
      className={`${className} export-file-button export-file-green`}
      onClick={handleExport}
      disabled={exporting}
    >
      <Download size={16} /> {exporting ? 'Đang xuất Excel…' : 'Xuất Excel'}
    </button>
  );
}
