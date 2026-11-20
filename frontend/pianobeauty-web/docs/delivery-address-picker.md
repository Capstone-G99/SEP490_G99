# Địa chỉ giao hàng

Form tạo/sửa đơn xuất hàng hỗ trợ gợi ý địa chỉ, chọn/kéo ghim và lấy địa chỉ từ tọa độ. Người dùng vẫn có thể nhập địa chỉ thủ công khi dịch vụ không phản hồi. Sửa địa chỉ trực tiếp sẽ xóa ghim cũ để tránh lưu tọa độ không khớp.

## Quy trình xác nhận

1. Nhập địa chỉ, chọn một gợi ý. Bản đồ tự mở và đặt ghim đúng kết quả đã chọn.
   Trường địa chỉ trong cửa sổ bản đồ cũng có gợi ý: nhập lại và chọn kết quả để di chuyển bản đồ, đặt lại ghim. Không tự chọn kết quả đầu tiên khi chỉ mở bản đồ.
2. Kéo ghim đến cổng/lối vào/điểm nhận thực tế. Địa chỉ gần ghim tự cập nhật.
3. Kiểm tra số nhà/đường và bổ sung căn hộ, tầng, ngõ hoặc hướng dẫn trong trường chi tiết riêng. Di chuyển ghim không xóa phần chi tiết này.
4. Bấm **Xác nhận địa chỉ** để ghi nhận địa chỉ và GPS; bấm Hủy sẽ không ghi nhận bản nháp trên bản đồ.
5. Khi lưu đơn, lưu cả địa chỉ đầy đủ, địa chỉ gốc từ geocoding, chi tiết và tọa độ. Màn hình giao hàng có liên kết mở đúng GPS bằng Google Maps.

## Cấu hình

- Backend `Geocoding:BaseUrl` (hoặc `Geocoding__BaseUrl`): mặc định `https://photon.komoot.io`.
- Backend `Geocoding:CountryCode`: mặc định `VN`; để trống nếu cần tìm kiếm toàn thế giới.
- Frontend dùng [OpenFreeMap](https://openfreemap.org/quick_start/) mặc định và chuyển sang ảnh nền OpenStreetMap khi không tải được lớp bản đồ vector.
- Có thể đặt `VITE_MAP_TILE_URL` và `VITE_MAP_ATTRIBUTION` để dùng nguồn ảnh nền riêng. Điền ghi công của nhà cung cấp và build lại frontend sau khi đổi cấu hình.

API nội bộ: `GET /api/v1/addresses/search?query=...` và `GET /api/v1/addresses/reverse?latitude=...&longitude=...`; yêu cầu đăng nhập và quyền xem kho. Gợi ý tự cập nhật khi nhập từ 3 ký tự, sau khoảng nghỉ gõ 220ms. Backend giới hạn tối đa 1 yêu cầu ra ngoài mỗi giây và cache tối đa 256 kết quả trong 10 phút.

`deliveryInfo.latitude`, `deliveryInfo.longitude`, `deliveryInfo.geocodedAddress` và `deliveryInfo.addressDetails` được lưu cùng khối `DELIVERY_INFO` trong `OutboundOrder.WorkflowData` hiện có. `deliveryAddress` chứa địa chỉ gốc ghép với chi tiết giao hàng. Không cần thay đổi cấu trúc database. Cả cặp tọa độ phải cùng có giá trị hoặc cùng để trống.

Photon public phù hợp với lưu lượng nhỏ và không cam kết khả dụng. Khi vận hành với lưu lượng lớn, cấu hình máy chủ Photon riêng và nhà cung cấp tile phù hợp. Bản đồ chỉ tải khi người dùng mở; không tải trước/offline, không che ghi công.

Nguồn: [Photon API và chính sách demo](https://github.com/komoot/photon), [Photon API](https://github.com/komoot/photon/blob/master/docs/api-v1.md), [Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html), [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).
