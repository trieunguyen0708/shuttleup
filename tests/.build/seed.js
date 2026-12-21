"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUGGESTED_COURTS = exports.BOOKING_STATUS_LABEL = void 0;
exports.seedRoster = seedRoster;
exports.seedSavedCourts = seedSavedCourts;
const logic_1 = require("./logic");
exports.BOOKING_STATUS_LABEL = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã đặt',
    done: 'Đã chơi',
    cancelled: 'Đã huỷ',
};
/** Neutral sample roster for the store build ("Người chơi 1"…"Người chơi 8"),
 *  keeping a realistic session shape; fully editable in-app. */
function seedRoster() {
    const defs = [
        { name: 'Người chơi 1', gender: 'male', skill: 'TBY-', size: 2, guests: ['female'] },
        { name: 'Người chơi 2', gender: 'male', skill: 'TBY-', size: 1, guests: [] },
        { name: 'Người chơi 3', gender: 'male', skill: 'TBY', size: 2, guests: ['female'] },
        { name: 'Người chơi 4', gender: 'female', skill: 'TBY-', size: 2, guests: ['female'] },
        { name: 'Người chơi 5', gender: 'male', skill: 'TBY', size: 1, guests: [] },
        { name: 'Người chơi 6', gender: 'male', skill: 'TBY', size: 1, guests: [] },
        { name: 'Người chơi 7', gender: 'male', skill: 'TBY', size: 2, guests: ['female'] },
        { name: 'Người chơi 8', gender: 'female', skill: 'Y', size: 1, guests: [] },
    ];
    let players = [];
    for (const d of defs) {
        const h = {
            id: (0, logic_1.uid)('player'),
            name: d.name,
            gender: d.gender,
            skill: d.skill,
            partySize: 1,
            guestOfId: null,
            guestGenders: [],
            guestSkills: [],
            active: true,
            games: 0,
            moneyExcluded: false,
            paid: false,
        };
        players.push(h);
        if (d.size > 1) {
            // Create the slots with the host-gender default, then set each guest's
            // own gender explicitly so the remembered genders are the seeded ones.
            players = (0, logic_1.setPartySize)(players, h.id, d.size);
            const guests = players.filter((p) => p.guestOfId === h.id);
            guests.forEach((g, i) => {
                const wanted = d.guests[i];
                if (wanted && wanted !== g.gender) {
                    players = players.map((p) => {
                        if (p.id === g.id)
                            return { ...p, gender: wanted };
                        if (p.id === h.id) {
                            const memory = [...p.guestGenders];
                            memory[i] = wanted;
                            return { ...p, guestGenders: memory };
                        }
                        return p;
                    });
                }
            });
        }
    }
    return players;
}
function seedSavedCourts() {
    return [
        {
            id: (0, logic_1.uid)('court'),
            name: 'Sân Cầu Lông Thắng Lợi',
            address: '210 Thích Quảng Đức, Phường Thủ Dầu Một, TP. Hồ Chí Minh',
            district: 'Thủ Dầu Một',
            phone: '0969234432',
            openHours: '5h – 23h30',
            courtsCount: 18,
            pricePerHour: null,
            priceNote: '60.000–80.000đ/giờ (tham khảo)',
            notes: 'Nằm trong Nhà Hàng Khách Sạn Thắng Lợi (trước thuộc phường Phú Cường, TP. Thủ Dầu Một, Bình Dương cũ). Sân đạt tiêu chuẩn thi đấu.',
            isFavorite: false,
        },
        {
            id: (0, logic_1.uid)('court'),
            name: 'HT.LO Badminton',
            address: '70 Bùi Quốc Khánh, Thủ Dầu Một, TP. Hồ Chí Minh',
            district: 'Thủ Dầu Một',
            phone: '0345585454',
            openHours: '',
            courtsCount: null,
            pricePerHour: null,
            priceNote: 'Sáng 60.000đ/giờ – tối 80.000đ/giờ (tham khảo)',
            notes: 'CLB HT.LO Badminton (Chánh Nghĩa, Thủ Dầu Một). Sân trong nhà, có lớp học và nhóm vãng lai tối thứ 3 & thứ 5 (19h–21h).',
            isFavorite: false,
        },
    ];
}
/**
 * Built-in suggestions whose full details are reliably recorded in the user's
 * memory files (~/memory/2026-11-16.md shortlist). The web version lists 18
 * Bình Dương courts, but the remaining ones are only recorded by name/area,
 * so they are not reconstructed here.
 */
exports.SUGGESTED_COURTS = [
    {
        name: 'Sân Cầu Lông Ô Tô Văn Hiền',
        address: '264/87 Nguyễn Thị Minh Khai, Thủ Dầu Một, Bình Dương',
        district: 'Thủ Dầu Một',
        phone: '0813761969',
        openHours: '5h – 22h',
        courtsCount: 9,
        pricePerHour: null,
        priceNote: '65.000–100.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Thành Nam',
        address: '220 Nguyễn Đức Thuận, Hiệp Thành, Thủ Dầu Một, Bình Dương',
        district: 'Thủ Dầu Một',
        phone: '0961271236',
        openHours: '',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '',
    },
    {
        name: 'Sân Cầu Lông Liên Anh',
        address: '1045/79 QL13, Hiệp An, Thủ Dầu Một, Bình Dương',
        district: 'Thủ Dầu Một',
        phone: '',
        openHours: '',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '50.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Gia Hân',
        address: '80 Võ Thị Sáu, Đông Hòa, Dĩ An, Bình Dương',
        district: 'Dĩ An',
        phone: '0919798797',
        openHours: '0h – 24h',
        courtsCount: 18,
        pricePerHour: null,
        priceNote: '40.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Huy Cường',
        address: '9 Nguyễn Văn Siêu, Dĩ An, Bình Dương',
        district: 'Dĩ An',
        phone: '0916273673',
        openHours: '',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '',
    },
    {
        name: 'Sân Cầu Lông Ao An',
        address: '1015 Mỹ Phước – Tân Vạn, Dĩ An, Bình Dương',
        district: 'Dĩ An',
        phone: '0909106906',
        openHours: '4h30 – 22h',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '50.000–60.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông VSIP',
        address: 'Nhà Thi Đấu Đa Năng Bình Dương, đường D19, KDC Vietsing, An Phú, Thuận An, Bình Dương',
        district: 'Thuận An',
        phone: '0977973176',
        openHours: '',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '50.000–70.000đ/giờ (tham khảo)',
    },
    // --- 20 sân bổ sung từ Alobo (datlich.alobo.vn), thu thập 20/11/2026,
    // anh duyệt nhập 21/11/2026. Địa chỉ giữ nguyên như Alobo hiển thị, chỉ
    // đổi đuôi "Bình Dương" -> "TP. Hồ Chí Minh". ---
    // THỦ DẦU MỘT: 5 sân
    {
        name: 'Sân Cầu Lông Cộng Đồng 1',
        address: '1 Huỳnh Thúc Kháng, Hòa Phú, Thủ Dầu Một, TP. Hồ Chí Minh',
        district: 'Thủ Dầu Một',
        phone: '0937161328',
        openHours: '5h30 – 22h',
        courtsCount: 4,
        pricePerHour: null,
        priceNote: '80.000–100.000đ/giờ (tham khảo)',
    },
    {
        name: 'CLB Cầu Lông Lê Vũ',
        address: '566 Nguyễn Đức Thuận, Khu 5, Phường Hiệp Thành, TP. Thủ Dầu Một, TP. Hồ Chí Minh',
        district: 'Thủ Dầu Một',
        phone: '',
        openHours: '5h – 24h',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '60.000–100.000đ/giờ (tham khảo)',
    },
    {
        name: 'CLB Cầu Lông & Pickleball Phúc Quân',
        address: '7 Nguyễn Văn Bè, Phú Cường, Thủ Dầu Một, TP. Hồ Chí Minh',
        district: 'Thủ Dầu Một',
        phone: '0566943943',
        openHours: '5h – 22h',
        courtsCount: 8,
        pricePerHour: null,
        priceNote: '50.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'Hoàng Gia Pickleball - Badminton',
        address: '45B Yersin, Hiệp Thành, Thủ Dầu Một, TP. Hồ Chí Minh',
        district: 'Thủ Dầu Một',
        phone: '0814134502',
        openHours: '5h – 22h',
        courtsCount: 6,
        pricePerHour: null,
        priceNote: '50.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'JJ Sports Badminton',
        address: '109 Đường Một Tháng Mười Hai, Phường Phú Lợi, Thủ Dầu Một, TP. Hồ Chí Minh',
        district: 'Thủ Dầu Một',
        phone: '0971975971',
        openHours: '5h – 22h',
        courtsCount: 9,
        pricePerHour: null,
        priceNote: '30.000–80.000đ/giờ (tham khảo)',
    },
    // DĨ AN: 8 sân
    {
        name: 'Sân Cầu Lông Đông An 2',
        address: 'WQ88+W6, khu phố Đông Chiêu, Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '',
        openHours: '5h – 23h30',
        courtsCount: 10,
        pricePerHour: null,
        priceNote: '50.000–60.000đ/giờ (tham khảo)',
    },
    {
        name: 'CLB Cầu Lông Chiêu Liêu',
        address: '135 Đường Chiêu Liêu, khu phố Đông Chiêu A, phường Tân Đông Hiệp, Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '0913957985',
        openHours: '0h – 24h',
        courtsCount: 7,
        pricePerHour: null,
        priceNote: '70.000đ/giờ',
    },
    {
        name: 'CLB Thể Thao Toriido',
        address: '347 ĐT743B, Tân Đông Hiệp, Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '',
        openHours: '0h – 24h',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '60.000đ/giờ (vãng lai)',
    },
    {
        name: 'TH Badminton',
        address: '166 Võ Thị Sáu, Khu phố Tây A, Đông Hòa, Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '0909368603',
        openHours: '0h – 24h',
        courtsCount: 6,
        pricePerHour: null,
        priceNote: '50.000–80.000đ/giờ (tham khảo)',
    },
    {
        name: 'CLB Cầu Lông Đông Minh Sport',
        address: '128 Võ Thị Sáu, KP. Tây A, Phường Đông Hòa, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '0932010186',
        openHours: '5h – 23h',
        courtsCount: 6,
        pricePerHour: null,
        priceNote: '55.000–65.000đ/giờ (tham khảo)',
    },
    {
        name: 'Cầu Lông HL Sport',
        address: '23/1 đường Trần Hưng Đạo, Khu Phố Tây B, Đông Hòa, Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '0365716824',
        openHours: '5h – 23h',
        courtsCount: 6,
        pricePerHour: null,
        priceNote: '35.000–60.000đ/giờ (tham khảo)',
    },
    {
        name: 'Streak Badminton',
        address: 'Đường E, Trung tâm Hành chính Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '0354288678',
        openHours: '0h – 24h',
        courtsCount: 4,
        pricePerHour: null,
        priceNote: '60.000–100.000đ/giờ (tham khảo)',
    },
    {
        name: 'CLB Cầu Lông TPT Sport - Làng Đại Học',
        address: 'Đ. Tôn Thất Tùng, Đông Hoà, Dĩ An, TP. Hồ Chí Minh',
        district: 'Dĩ An',
        phone: '0374857068',
        openHours: '6h – 22h',
        courtsCount: 6,
        pricePerHour: null,
        priceNote: '50.000–80.000đ/giờ (tham khảo)',
    },
    // THUẬN AN: 7 sân
    {
        name: 'Sân Cầu Lông Hải Đăng Thuận An',
        address: 'B227M, khu phố Bình Hoà, phường Bình Nhâm, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '0943191717',
        openHours: '5h – 22h',
        courtsCount: 8,
        pricePerHour: null,
        priceNote: '40.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông YO TSB Thuận Giao',
        address: 'Thuận Giao 19, Hoà Lân 2, Thuận Giao, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '0844454579',
        openHours: '5h – 22h',
        courtsCount: 7,
        pricePerHour: null,
        priceNote: '40.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Hải An',
        address: '151A QL13, KP Đông Ba, Bình Hoà, Thuận An, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '0909719487',
        openHours: '5h – 23h',
        courtsCount: 7,
        pricePerHour: null,
        priceNote: '50.000–70.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Minh Nhật',
        address: '17/35 Bình Chuẩn 28, Bình Chuẩn, Thuận An, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '0967633844',
        openHours: '5h – 23h',
        courtsCount: 6,
        pricePerHour: null,
        priceNote: '40.000–60.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Bi Badminton',
        address: '399c/2 Khu Phố Thạnh Lợi, Phường An Thạnh, TP. Thuận An, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '0971232606',
        openHours: '5h – 22h',
        courtsCount: 3,
        pricePerHour: null,
        priceNote: '30.000–60.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Hùng Hải',
        address: '18B/2A Đường Bùi Hữu Nghĩa, khu phố Bình Đăng, Phường Bình Hoà, TP. Thuận An, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '',
        openHours: '5h – 22h',
        courtsCount: null,
        pricePerHour: null,
        priceNote: '55.000–60.000đ/giờ (tham khảo)',
    },
    {
        name: 'Sân Cầu Lông Năm Trúc',
        address: '19/3 Đường Lái Thiêu 110, Lái Thiêu, Thuận An, TP. Hồ Chí Minh',
        district: 'Thuận An',
        phone: '',
        openHours: '5h – 23h',
        courtsCount: 4,
        pricePerHour: null,
        priceNote: '40.000–70.000đ/giờ (tham khảo)',
    },
];
