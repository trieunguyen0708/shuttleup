"use strict";
// Static directory data: badminton shops and coaches/classes in the old
// Binh Duong area (Thu Dau Mot / Thuan An / Di An, now Ho Chi Minh City).
// Names, addresses and phones are corroborated by multiple local review
// sources (collected 2026-11-17). rating / ratingCount are Google Maps
// values verified at collection time; null means no verified figure —
// the card then shows the review note only, never an invented number.
Object.defineProperty(exports, "__esModule", { value: true });
exports.COACHES = exports.SHOPS = void 0;
exports.byRating = byRating;
exports.dirRatingKey = dirRatingKey;
exports.byUserRating = byUserRating;
exports.SHOPS = [
    {
        id: 'shop-vnb-tdm',
        featured: true, // demo slot for the paid "Nổi bật" placement (built 2026-11-21)
        name: 'VNB Sports Thủ Dầu Một',
        address: '16 Trần Văn Ơn, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '0886774776',
        hours: '8h–20h (T2–T7), 8h–18h (CN)',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đan vợt'],
        rating: 4.8,
        ratingCount: 252,
        note: 'Chi nhánh của hệ thống shop cầu lông lớn nhất Việt Nam (ShopVNB): hàng chính hãng Yonex, Victor, Lining…; có đan vợt bằng máy điện tử.',
        stringing: { tier: 'pro', note: 'Đan vợt bằng máy điện tử đạt chuẩn quốc tế, số kg chuẩn.' },
    },
    {
        id: 'shop-vnb-thuan-an',
        name: 'VNB Sports Thuận An',
        address: '53B Nguyễn Văn Tiết, Lái Thiêu, Thuận An, TP. Hồ Chí Minh',
        area: 'Thuận An',
        phone: '0944222446',
        hours: '',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đan vợt'],
        rating: 4.8,
        ratingCount: 106,
        note: 'Chi nhánh VNB Sports tại Lái Thiêu, Thuận An — cùng hệ thống ShopVNB chính hãng. Địa chỉ theo Google Maps là 53B Nguyễn Văn Tiết (một số trang còn ghi số 119).',
        stringing: { tier: 'fast', note: 'Có dịch vụ đan/căng vợt tại shop (hệ thống VNB).' },
    },
    {
        id: 'shop-vnb-di-an',
        name: 'VNB Sports Dĩ An',
        address: '431 Trần Hưng Đạo, Dĩ An, TP. Hồ Chí Minh',
        area: 'Dĩ An',
        phone: '0909318373',
        hours: 'Đến 21h',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đan vợt'],
        rating: 4.9,
        ratingCount: 217,
        note: 'Chi nhánh VNB Sports tại Dĩ An — cùng hệ thống ShopVNB chính hãng.',
        stringing: { tier: 'fast', note: 'Có dịch vụ đan/căng vợt tại shop (hệ thống VNB).' },
    },
    {
        id: 'shop-bich-ngoc',
        name: 'Bích Ngọc Sport',
        address: '278 Cách Mạng Tháng 8, Phú Cường, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '0908291779',
        hours: 'Đến 22h',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đan vợt'],
        rating: 4.5,
        ratingCount: 64,
        note: 'Được nhiều trang review xếp hạng 1 shop cầu lông tại Bình Dương; bảo hành tốt, có máy đan vợt điện tử, nhân viên tư vấn nhiệt tình.',
        stringing: { tier: 'pro', note: 'Có máy đan vợt điện tử Pro Kennex P8800.' },
    },
    {
        id: 'shop-quang-sport',
        name: 'Quang Sport',
        address: 'D19, KDC VietSing, An Phú, Thuận An, TP. Hồ Chí Minh',
        area: 'Thuận An',
        phone: '0977973176',
        hours: 'Đến 22h',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đan vợt', 'Lớp học'],
        rating: 5.0,
        ratingCount: 674,
        note: 'Shop chuyên cầu lông & pickleball; chủ shop am hiểu cầu lông, tư vấn trực tiếp; căng vợt lấy liền, có sân cho thuê và lớp học cầu lông.',
        stringing: { tier: 'fast', note: 'Căng vợt lấy liền tại shop; có hàn vợt, thay quấn cán, thay gen.' },
    },
    {
        id: 'shop-minh-sport',
        name: 'Minh Sport',
        address: '400 Đại Lộ Bình Dương, Phú Lợi, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '02743856271',
        hours: 'Đến 21h',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đồng phục đội'],
        rating: 4.4,
        ratingCount: 64,
        note: 'Shop thể thao lâu năm gần siêu thị GO (Big C cũ); nhận may đồng phục thể thao cho đội/nhóm từ 8 bộ.',
    },
    {
        id: 'shop-vn-smash',
        name: 'VN SMASH Bình Dương',
        address: '129 Huỳnh Văn Lũy, Phú Lợi, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '',
        hours: '',
        tags: ['Vợt', 'Quần áo', 'Giày'],
        rating: 4.9,
        ratingCount: 174,
        note: 'Shop cầu lông & pickleball; chế độ bảo hành vợt được người chơi địa phương đánh giá tốt.',
    },
    {
        id: 'shop-thai-hien',
        name: 'Thái Hiền Sport',
        address: '224 Đường 30/4, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '0898497191',
        hours: 'Đến 21h',
        tags: ['Vợt', 'Quần áo', 'Giày'],
        rating: 4.7,
        ratingCount: 209,
        note: 'Siêu thị thể thao hơn 30 năm kinh nghiệm tại Bình Dương; hàng chính hãng, giá hợp lý.',
    },
    {
        id: 'shop-phi-van',
        name: 'Phi Vân Sports',
        address: '43 Đường 30/4, Phú Hòa, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '0919888401',
        hours: 'Đến 21h30',
        tags: ['Vợt', 'Quần áo', 'Đan vợt'],
        rating: 4.9,
        ratingCount: 250,
        note: 'Chuyên cầu lông — bóng đá — bóng bàn; đan vợt bằng máy điện tử theo chuẩn Yonex, Lining.',
        stringing: { tier: 'pro', note: 'Đan vợt bằng máy điện tử theo tiêu chuẩn Yonex, Lining.' },
    },
    {
        id: 'shop-the-cuong',
        name: 'Thế Cường Sports',
        address: '610 Lê Hồng Phong, Phú Hòa, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '0889737349',
        hours: 'Đến 20h',
        tags: ['Vợt', 'Giày', 'Phụ kiện'],
        rating: 5.0,
        ratingCount: 3,
        note: 'Cửa hàng dụng cụ thể thao lâu năm trên đường Lê Hồng Phong; giá hợp lý, có bảo trì dụng cụ.',
    },
    {
        id: 'shop-viet-phuong',
        name: 'Shop Cầu Lông Lái Thiêu',
        address: '59 Nguyễn Văn Tiết, Lái Thiêu, Thuận An, TP. Hồ Chí Minh',
        area: 'Thuận An',
        phone: '',
        hours: '',
        tags: ['Vợt', 'Quần áo', 'Giày'],
        rating: 4.1,
        ratingCount: 28,
        note: 'Shop cầu lông tại Lái Thiêu từ năm 2018; đủ vợt, quần áo, giày của Yonex, Victor, Kawasaki, Flypower…',
    },
    {
        id: 'shop-nguyen-binh',
        name: 'Nguyễn Bính Sport',
        address: '45 Đường L, TTHC Dĩ An, Dĩ An, TP. Hồ Chí Minh',
        area: 'Dĩ An',
        phone: '',
        hours: '',
        tags: ['Vợt', 'Quần áo', 'Giày', 'Đan vợt'],
        rating: 5.0,
        ratingCount: 3,
        note: 'Địa chỉ mua dụng cụ cầu lông được tin chọn tại Dĩ An; đan vợt máy điện tử đạt chuẩn BWF.',
        stringing: { tier: 'pro', note: 'Đan vợt bằng máy điện tử đạt chuẩn BWF.' },
    },
];
exports.COACHES = [
    {
        id: 'coach-yonex',
        name: 'CLB Cầu Lông Yonex',
        address: '102 Đường 30/4, Phú Hòa, Thủ Dầu Một, TP. Hồ Chí Minh',
        area: 'Thủ Dầu Một',
        phone: '',
        hours: '',
        tags: ['Mọi lứa tuổi 5–35', 'Cơ bản → nâng cao'],
        rating: null,
        ratingCount: null,
        note: 'Được đánh giá cao về chất lượng giảng dạy; giáo viên nhiều năm kinh nghiệm, dạy kỹ thuật từ cơ bản đến nâng cao và chiến thuật thi đấu. Website: daycaulong-yonex.com Hiện chưa thấy CLB trên Google Maps nên chưa có số sao.',
    },
    {
        id: 'coach-minh-nhat',
        name: 'CLB Minh Nhật',
        address: '17/35 Bình Chuẩn 28, An Phú, Thuận An, TP. Hồ Chí Minh',
        area: 'Thuận An',
        phone: '',
        hours: '',
        tags: ['Thiếu nhi 5–16 tuổi'],
        rating: 4.4,
        ratingCount: 37,
        note: 'Lớp dạy cầu lông chuyên nghiệp cho thiếu nhi; đội ngũ giảng viên có kỹ năng và thành tích thi đấu nhiều năm.',
    },
    {
        id: 'coach-ao-an',
        name: 'CLB Cầu Lông Ao An',
        address: '1015 Đường Mỹ Phước – Tân Vạn, Đông Hòa, Dĩ An, TP. Hồ Chí Minh',
        area: 'Dĩ An',
        phone: '',
        hours: '',
        tags: ['Học sinh', 'Mọi trình độ'],
        rating: 4.5,
        ratingCount: 15,
        note: 'CLB quen thuộc với học sinh khu vực Dĩ An; huấn luyện viên giàu kinh nghiệm, kèm cặp tận tình. Website: sancaulongaoan.com',
    },
    {
        id: 'coach-quang-sport',
        featured: true, // demo slot for the paid "Nổi bật" placement (built 2026-11-21)
        name: 'Lớp học Quang Sport',
        address: 'D19, KDC VietSing, An Phú, Thuận An, TP. Hồ Chí Minh',
        area: 'Thuận An',
        phone: '0977973176',
        hours: '',
        tags: ['Cơ bản', 'Nâng cao'],
        rating: 5.0,
        ratingCount: 674,
        note: 'Lớp cầu lông cơ bản và nâng cao tại sân của Quang Sport; có hỗ trợ tìm bạn, ghép nhóm chơi.',
    },
];
/** Highest rated first; entries without a verified rating go last. */
function byRating(entries) {
    return [...entries].sort((a, b) => {
        if (a.rating === null && b.rating === null)
            return 0;
        if (a.rating === null)
            return 1;
        if (b.rating === null)
            return -1;
        if (b.rating !== a.rating)
            return b.rating - a.rating;
        return (b.ratingCount ?? 0) - (a.ratingCount ?? 0);
    });
}
/** Key under which a user star rating is stored for a directory entry. */
function dirRatingKey(group, id) {
    return `${group}:${id}`;
}
/** Highest user-rated first (unrated = 0, goes last). */
function byUserRating(entries, ratings, group) {
    return [...entries].sort((a, b) => (ratings[dirRatingKey(group, b.id)] ?? 0) - (ratings[dirRatingKey(group, a.id)] ?? 0));
}
