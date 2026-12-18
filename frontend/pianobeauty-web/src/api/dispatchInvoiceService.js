import axiosClient from './axiosClient';

const EXPORT_ERROR = 'Không thể tải file Excel hóa đơn. Vui lòng thử lại.';

export async function downloadDispatchInvoice(
  dispatchOrderId,
  orderCode,
  includeSellerDetails = false,
) {
  let file;
  try {
    const response = await axiosClient.get(
      `/api/v1/dispatch-orders/${dispatchOrderId}/invoice-export`,
      {
        responseType: 'blob',
        params: { includeSellerDetails },
      },
    );
    file = response.data;
  } catch (error) {
    const responseBody = error.response?.data;
    const details =
      typeof responseBody?.text === 'function'
        ? await responseBody
            .text()
            .then(JSON.parse)
            .catch(() => null)
        : responseBody;
    throw new Error(details?.message || EXPORT_ERROR);
  }
  if (!file?.type?.includes('spreadsheetml.sheet')) {
    throw new Error(EXPORT_ERROR);
  }

  const fileCode = (orderCode || String(dispatchOrderId)).replace(/[^A-Za-z0-9_-]/g, '-');
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  const fileSuffix = includeSellerDetails ? '' : '-EasyInvoice';
  link.download = `Hoa-don-${fileCode}${fileSuffix}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
