// Static content: physical conditioning for badminton (ren luyen the chat).
// Exercises are grouped by the physical quality they train; every entry is
// bodyweight / household-equipment friendly so the group can train at home
// or warm up at the court. Weekly plan + safety notes live here too so the
// section component stays purely presentational.

export type TrainingDifficulty = 'Dễ' | 'Trung bình' | 'Khó';

export type TrainingCategory =
  | 'Chân & sức bật'
  | 'Cổ tay & vai'
  | 'Sức bền'
  | 'Linh hoạt & giãn cơ'
  | 'Phản xạ & di chuyển';

export const TRAINING_CATEGORIES: TrainingCategory[] = [
  'Chân & sức bật',
  'Cổ tay & vai',
  'Sức bền',
  'Linh hoạt & giãn cơ',
  'Phản xạ & di chuyển',
];

export interface TrainingExercise {
  id: string;
  name: string;
  category: TrainingCategory;
  /** Muscle group / skill the exercise trains. */
  target: string;
  difficulty: TrainingDifficulty;
  equipment: string;
  /** Sets x reps, or duration text. */
  sets: string;
  /** 3-5 short how-to steps. */
  steps: string[];
}

export const EXERCISES: TrainingExercise[] = [
  // ---------------------------------------------------------- Chân & sức bật
  {
    id: 'squat-jump',
    name: 'Nhảy squat bật cao',
    category: 'Chân & sức bật',
    target: 'Đùi trước, mông — sức bật cho cú nhảy đập cầu',
    difficulty: 'Trung bình',
    equipment: 'Không cần dụng cụ',
    sets: '3 hiệp × 10 lần, nghỉ 60 giây giữa hiệp',
    steps: [
      'Đứng hai chân rộng bằng vai, mũi chân hơi hướng ra ngoài.',
      'Ngồi xuống như ngồi ghế, đùi song song mặt đất, ngực giữ thẳng.',
      'Dùng lực chân bật nhảy thẳng lên cao nhất có thể, hai tay vung lên theo.',
      'Tiếp đất nhẹ bằng nửa bàn chân trước, gối hơi khuỵu rồi lặp lại ngay.',
    ],
  },
  {
    id: 'walking-lunge',
    name: 'Chùng chân bước tới',
    category: 'Chân & sức bật',
    target: 'Đùi, mông — bước chùng bắt cầu trước lưới',
    difficulty: 'Trung bình',
    equipment: 'Không cần dụng cụ',
    sets: '3 hiệp × 8 lần mỗi chân',
    steps: [
      'Đứng thẳng, bước một chân dài về phía trước.',
      'Hạ người xuống cho gối trước vuông góc, gối sau gần chạm đất.',
      'Đẩy gót chân trước để đứng lên và bước tiếp chân còn lại.',
      'Giữ thân người thẳng, mắt nhìn thẳng trong suốt bài tập.',
    ],
  },
  {
    id: 'calf-raise',
    name: 'Nhón gót đứng',
    category: 'Chân & sức bật',
    target: 'Bắp chân, cổ chân — bật nhảy và đổi hướng nhanh',
    difficulty: 'Dễ',
    equipment: 'Không cần dụng cụ (đứng ở bậc thềm càng tốt)',
    sets: '3 hiệp × 20 lần, lên chậm xuống chậm',
    steps: [
      'Đứng thẳng, hai chân rộng bằng hông, có thể vịn tường để giữ thăng bằng.',
      'Nhón gót nâng người lên cao nhất, giữ 1 giây ở vị trí cao nhất.',
      'Hạ gót xuống chậm trong 2–3 giây rồi lặp lại.',
      'Muốn tăng độ khó: tập từng chân một.',
    ],
  },
  {
    id: 'wall-sit',
    name: 'Ngồi dựa tường',
    category: 'Chân & sức bật',
    target: 'Đùi trước — sức bền cơ chân cho thế thủ thấp',
    difficulty: 'Dễ',
    equipment: 'Tường phẳng',
    sets: '3 hiệp × 40 giây, nghỉ 40 giây giữa hiệp',
    steps: [
      'Dựa lưng sát tường, trượt người xuống đến khi đùi song song mặt đất.',
      'Hai chân rộng bằng vai, gối không vượt quá mũi chân.',
      'Giữ nguyên tư thế, thở đều, bụng hơi siết lại.',
      'Chân mỏi và rung nhẹ là bình thường — giữ thêm vài giây rồi đứng lên chậm.',
    ],
  },
  {
    id: 'step-up',
    name: 'Bước lên bục',
    category: 'Chân & sức bật',
    target: 'Đùi, mông — lực đẩy chân khi lao về trước bắt cầu',
    difficulty: 'Dễ',
    equipment: 'Bậc thềm hoặc ghế chắc cao 30–40 cm',
    sets: '3 hiệp × 10 lần mỗi chân',
    steps: [
      'Đặt cả bàn chân lên bục, gối thẳng hàng với mũi chân.',
      'Dùng lực của chân trên bục để đứng thẳng lên, chân còn lại nâng gối cao.',
      'Hạ người xuống chậm, giữ thăng bằng tốt.',
      'Đổi chân sau khi đủ số lần, không dùng đà quán tính.',
    ],
  },

  // ------------------------------------------------------------ Cổ tay & vai
  {
    id: 'wrist-curl',
    name: 'Gập cổ tay với chai nước',
    category: 'Cổ tay & vai',
    target: 'Cơ gập cổ tay — lực đánh cầu và kiểm soát mặt vợt',
    difficulty: 'Dễ',
    equipment: 'Chai nước 500 ml – 1 lít',
    sets: '3 hiệp × 15 lần mỗi tay',
    steps: [
      'Ngồi, đặt cẳng tay lên đùi, bàn tay thò ra ngoài gối, lòng bàn tay hướng lên.',
      'Cầm chai nước, hạ cổ tay xuống chậm hết biên độ.',
      'Gập cổ tay nâng chai lên cao nhất có thể.',
      'Hạ xuống chậm trong 2 giây; đổi tay sau mỗi hiệp.',
    ],
  },
  {
    id: 'racket-rotation',
    name: 'Xoay cẳng tay với vợt',
    category: 'Cổ tay & vai',
    target: 'Cơ xoay cẳng tay — chuyển đổi mặt vợt nhanh khi thủ/phản công',
    difficulty: 'Dễ',
    equipment: 'Vợt cầu lông',
    sets: '3 hiệp × 12 lần mỗi chiều, mỗi tay',
    steps: [
      'Cầm vợt, khuỷu tay gập 90 độ và ép sát vào sườn.',
      'Giữ khuỷu cố định, xoay cẳng tay cho mặt vợt úp xuống rồi ngửa lên.',
      'Xoay chậm, hết biên độ nhưng không thấy đau.',
      'Tăng độ khó: cầm vợt ở phần xa cán hơn hoặc dùng vợt nặng hơn.',
    ],
  },
  {
    id: 'band-external-rotation',
    name: 'Xoay ngoài vai với dây kháng lực',
    category: 'Cổ tay & vai',
    target: 'Cơ chóp xoay vai — bảo vệ khớp vai khi đập cầu',
    difficulty: 'Trung bình',
    equipment: 'Dây kháng lực',
    sets: '3 hiệp × 12 lần mỗi vai',
    steps: [
      'Móc dây vào tay nắm cửa ngang tầm khuỷu, đứng xoay người vuông góc với dây.',
      'Khuỷu tay gập 90 độ ép sát sườn, cầm đầu dây bằng tay ở xa cửa.',
      'Xoay cẳng tay ra ngoài như mở cánh cửa, khuỷu không rời khỏi sườn.',
      'Trả về chậm trong 2–3 giây; tập đủ số lần cho cả hai vai.',
    ],
  },
  {
    id: 'band-pull-apart',
    name: 'Kéo giãn dây ngang ngực',
    category: 'Cổ tay & vai',
    target: 'Vai sau, cơ giữa lưng — tư thế đứng và lực kéo cầu về sau',
    difficulty: 'Trung bình',
    equipment: 'Dây kháng lực',
    sets: '3 hiệp × 15 lần',
    steps: [
      'Hai tay cầm dây, duỗi thẳng trước ngực, ngang tầm vai.',
      'Kéo dây giãn sang hai bên đến khi dây gần chạm ngực.',
      'Ép hai xương bả vai lại gần nhau, giữ 1 giây.',
      'Trả tay về chậm, không thả dây đột ngột.',
    ],
  },
  {
    id: 'grip-squeeze',
    name: 'Bóp siết cán vợt',
    category: 'Cổ tay & vai',
    target: 'Lực nắm — giữ vợt chắc khi đập và đỡ cầu sát lưới',
    difficulty: 'Dễ',
    equipment: 'Vợt cầu lông hoặc bóng mềm',
    sets: '3 hiệp × 20 lần bóp mỗi tay',
    steps: [
      'Cầm cán vợt (hoặc bóng mềm) trong lòng bàn tay, cẳng tay đặt thoải mái.',
      'Bóp chặt hết sức trong 1 giây rồi thả lỏng hoàn toàn.',
      'Lặp lại nhịp nhàng, không nín thở.',
      'Cuối mỗi hiệp, bóp giữ chặt 10 giây rồi mới thả ra.',
    ],
  },

  // ---------------------------------------------------------------- Sức bền
  {
    id: 'jump-rope-intervals',
    name: 'Nhảy dây theo hiệp',
    category: 'Sức bền',
    target: 'Tim mạch, bắp chân — bền sức cho trận đấu kéo dài',
    difficulty: 'Trung bình',
    equipment: 'Dây nhảy',
    sets: '6 hiệp: nhảy 40 giây, nghỉ 20 giây',
    steps: [
      'Chỉnh dây: dẫm lên giữa dây, hai tay cầm kéo lên ngang nách là vừa.',
      'Nhảy thấp, chỉ nhấc gót 2–3 cm, tiếp đất bằng nửa bàn chân trước.',
      'Giữ khuỷu sát sườn, xoay dây bằng cổ tay chứ không vung cả tay.',
      'Ở hiệp cuối, tăng tốc trong 10 giây cuối nếu còn sức.',
    ],
  },
  {
    id: 'plank',
    name: 'Plank chống khuỷu',
    category: 'Sức bền',
    target: 'Cơ lõi (core) — ổn định thân người khi xoay mình đánh cầu',
    difficulty: 'Dễ',
    equipment: 'Không cần dụng cụ (có thảm càng tốt)',
    sets: '3 hiệp × 40 giây',
    steps: [
      'Chống hai khuỷu ngay dưới vai, duỗi thẳng hai chân ra sau.',
      'Siết bụng và mông, giữ lưng thẳng như một tấm ván.',
      'Không để hông sụp xuống hay đẩy lên quá cao.',
      'Thở đều; muốn khó hơn thì nâng một chân lên 5 giây rồi đổi chân.',
    ],
  },
  {
    id: 'side-plank',
    name: 'Plank nghiêng',
    category: 'Sức bền',
    target: 'Cơ liên sườn, cơ hông — thăng bằng khi với cầu xa thân',
    difficulty: 'Trung bình',
    equipment: 'Không cần dụng cụ (có thảm càng tốt)',
    sets: '3 hiệp × 30 giây mỗi bên',
    steps: [
      'Nằm nghiêng, chống khuỷu ngay dưới vai, hai chân duỗi thẳng chồng lên nhau.',
      'Nâng hông lên cho thân người thành một đường thẳng.',
      'Tay còn lại chống vào hông hoặc giơ thẳng lên trời.',
      'Giữ hông không đổ về trước hay sau; đổi bên sau mỗi hiệp.',
    ],
  },
  {
    id: 'mountain-climber',
    name: 'Leo núi tại chỗ',
    category: 'Sức bền',
    target: 'Tim mạch, cơ lõi, cơ gập hông — nhịp chân nhanh liên tục',
    difficulty: 'Trung bình',
    equipment: 'Không cần dụng cụ',
    sets: '3 hiệp × 30 giây, nghỉ 30 giây giữa hiệp',
    steps: [
      'Vào tư thế chống đẩy, hai tay ngay dưới vai, lưng giữ thẳng.',
      'Kéo gối phải về phía ngực rồi đổi chân liên tục như đang chạy tại chỗ.',
      'Giữ hông thấp và ổn định, không nhấp nhô quá nhiều.',
      'Tăng tốc dần trong hiệp nhưng vẫn kiểm soát được nhịp thở.',
    ],
  },
  {
    id: 'burpee-nhe',
    name: 'Burpee nhẹ (không chống đẩy)',
    category: 'Sức bền',
    target: 'Toàn thân — sức bền và bật nhảy ở cuối trận',
    difficulty: 'Khó',
    equipment: 'Không cần dụng cụ',
    sets: '3 hiệp × 8 lần, nghỉ 60 giây giữa hiệp',
    steps: [
      'Từ tư thế đứng, ngồi xổm xuống và đặt hai tay xuống đất.',
      'Đá hai chân ra sau về tư thế chống đẩy.',
      'Thu hai chân về rồi đứng dậy, bật nhảy nhẹ với hai tay giơ cao.',
      'Tiếp đất thật mềm; khi mệt có thể bỏ phần bật nhảy, chỉ đứng lên.',
    ],
  },

  // ----------------------------------------------------- Linh hoạt & giãn cơ
  {
    id: 'hip-9090',
    name: 'Xoay hông 90/90',
    category: 'Linh hoạt & giãn cơ',
    target: 'Khớp hông — mở hông cho bước chùng và xoay người',
    difficulty: 'Dễ',
    equipment: 'Thảm hoặc sàn mềm',
    sets: '2 hiệp × 8 lần mỗi bên, giữ 2 giây ở mỗi tư thế',
    steps: [
      'Ngồi trên thảm, hai gối gập 90 độ, một chân ở trước một chân ở sau như hình chữ Z.',
      'Giữ lưng thẳng, từ từ xoay cả hai gối sang phía ngược lại.',
      'Cố gắng cho cả hai gối chạm đất ở cả hai bên.',
      'Đi chậm theo nhịp thở, không ép khi thấy căng đau nhói.',
    ],
  },
  {
    id: 'thoracic-rotation',
    name: 'Xoay mở cột sống ngực',
    category: 'Linh hoạt & giãn cơ',
    target: 'Cột sống ngực, vai — biên độ vung vợt và với cầu trên cao',
    difficulty: 'Dễ',
    equipment: 'Thảm hoặc sàn mềm',
    sets: '2 hiệp × 8 lần mỗi bên',
    steps: [
      'Nằm nghiêng, hai gối gập co về trước, hai tay duỗi thẳng chắp lại trước mặt.',
      'Mở tay phía trên ra sau như mở một cuốn sách, mắt nhìn theo tay.',
      'Giữ hông và gối yên, chỉ xoay phần thân trên.',
      'Giữ ở vị trí mở 2 giây rồi khép lại; đổi bên sau khi đủ số lần.',
    ],
  },
  {
    id: 'cross-body-shoulder-stretch',
    name: 'Giãn vai chéo người',
    category: 'Linh hoạt & giãn cơ',
    target: 'Vai sau — thả lỏng khớp vai sau buổi đánh',
    difficulty: 'Dễ',
    equipment: 'Không cần dụng cụ',
    sets: 'Giữ 30 giây mỗi bên × 2 lần',
    steps: [
      'Duỗi thẳng một tay ngang qua trước ngực.',
      'Tay còn lại móc vào khuỷu và kéo nhẹ tay kia sát vào người.',
      'Cảm giác căng nhẹ ở sau vai là đúng; không giật mạnh.',
      'Thả ra từ từ rồi đổi bên.',
    ],
  },
  {
    id: 'wall-calf-stretch',
    name: 'Giãn bắp chân dựa tường',
    category: 'Linh hoạt & giãn cơ',
    target: 'Bắp chân, gân gót — giảm căng cứng sau khi di chuyển nhiều',
    difficulty: 'Dễ',
    equipment: 'Tường phẳng',
    sets: 'Giữ 30 giây mỗi bên × 2 lần',
    steps: [
      'Hai tay chống tường, một chân bước dài ra sau, gót chân chạm đất.',
      'Giữ chân sau thẳng, từ từ đổ người về phía tường.',
      'Cảm giác căng dọc bắp chân sau là đúng; giữ nguyên và thở đều.',
      'Muốn giãn sâu hơn xuống gân gót: hơi khuỵu gối của chân sau.',
    ],
  },
  {
    id: 'kneeling-hip-flexor-stretch',
    name: 'Giãn cơ gập hông tư thế quỳ',
    category: 'Linh hoạt & giãn cơ',
    target: 'Cơ gập hông, đùi trước — mở bước chùng dài trước lưới',
    difficulty: 'Dễ',
    equipment: 'Thảm hoặc khăn lót dưới gối',
    sets: 'Giữ 30 giây mỗi bên × 2 lần',
    steps: [
      'Quỳ một gối xuống thảm, chân còn lại bước lên trước như tư thế cầu hôn.',
      'Siết mông bên chân đang quỳ và đẩy hông nhẹ về phía trước.',
      'Cảm giác căng ở mặt trước hông và đùi của chân quỳ là đúng.',
      'Giữ lưng thẳng, không ưỡn lưng; đổi bên sau khi đủ thời gian.',
    ],
  },

  // ----------------------------------------------------- Phản xạ & di chuyển
  {
    id: 'six-corner-shadow',
    name: 'Di chuyển 6 góc không cầu (shadow)',
    category: 'Phản xạ & di chuyển',
    target: 'Bộ chân toàn sân — nền tảng của mọi pha di chuyển',
    difficulty: 'Trung bình',
    equipment: 'Sân cầu lông hoặc khoảng trống khoảng 6 × 6 m',
    sets: '4 hiệp × 30 giây, nghỉ 30 giây giữa hiệp',
    steps: [
      'Đứng ở trung tâm sân, thế thủ thấp, cầm vợt trước mặt.',
      'Di chuyển lần lượt tới 6 góc: 2 góc lưới, 2 góc ngang và 2 góc cuối sân.',
      'Ở mỗi góc làm động tác đánh giả: chùng chân ở lưới, nhảy đập ở cuối sân.',
      'Sau mỗi góc phải quay về trung tâm bằng bước nhỏ nhanh, không đi bộ.',
    ],
  },
  {
    id: 'ladder-drill',
    name: 'Chạy thang tốc độ',
    category: 'Phản xạ & di chuyển',
    target: 'Nhịp chân nhanh, phối hợp chân — bước đệm linh hoạt',
    difficulty: 'Trung bình',
    equipment: 'Thang dây, hoặc dùng phấn/băng keo vẽ ô trên sân',
    sets: '4 lượt đi – về, mỗi lượt đổi một kiểu bước',
    steps: [
      'Lượt 1: mỗi ô một bước, chạy nhẹ trên nửa bàn chân trước.',
      'Lượt 2: mỗi ô hai bước. Lượt 3: bước vào – ra ngang qua từng ô.',
      'Lượt 4: bước chéo xen kẽ hai chân qua các ô.',
      'Mắt nhìn thẳng về phía trước, tay vung tự nhiên như đang cầm vợt.',
    ],
  },
  {
    id: 'split-step-reaction',
    name: 'Bật tách chân theo hiệu lệnh',
    category: 'Phản xạ & di chuyển',
    target: 'Phản xạ xuất phát — sẵn sàng lao theo hướng cầu bất ngờ',
    difficulty: 'Trung bình',
    equipment: 'Không cần dụng cụ (có bạn tập hô hướng càng tốt)',
    sets: '4 hiệp × 20 giây',
    steps: [
      'Đứng thế thủ ở trung tâm, hai chân hơi rộng hơn vai, gối hơi khuỵu.',
      'Bật nhẹ tách hai chân (split step); ngay khi chạm đất, lao về hướng được hô: trái, phải, trước hoặc sau.',
      'Tập một mình thì tự hô hướng trong đầu mỗi lần bật, đổi hướng liên tục.',
      'Quay về trung tâm ngay sau mỗi lần lao ra, vào lại thế thủ.',
    ],
  },
  {
    id: 'lateral-shuffle',
    name: 'Di chuyển ngang + bước chéo',
    category: 'Phản xạ & di chuyển',
    target: 'Di chuyển hai biên — cứu cầu ngang nhanh mà không vấp',
    difficulty: 'Dễ',
    equipment: 'Sân cầu lông',
    sets: '4 hiệp × 20 giây',
    steps: [
      'Từ trung tâm, bước trượt ngang (shuffle) thật nhanh sang biên phải.',
      'Chạm biên thì bước chéo chân để quay về trung tâm.',
      'Đổi sang biên trái, giữ thân người thấp và mặt luôn hướng về lưới.',
      'Khi trượt ngang không bắt chéo hai chân vào nhau để tránh vấp ngã.',
    ],
  },
  {
    id: 'scissor-kick-recovery',
    name: 'Đá kéo bước sau + về trung tâm',
    category: 'Phản xạ & di chuyển',
    target: 'Đập cầu cuối sân xong hồi vị nhanh về trung tâm',
    difficulty: 'Khó',
    equipment: 'Vợt cầu lông + sân',
    sets: '3 hiệp × 8 lần mỗi bên',
    steps: [
      'Từ trung tâm, bước lùi chéo về góc cuối sân như chuẩn bị đập cầu.',
      'Bật nhảy xoay người trên không (đá kéo): chân sau đá ra sau, chân trước tiếp đất.',
      'Vung vợt làm động tác đập giả khi đang ở trên không.',
      'Tiếp đất xong lập tức bước nhỏ nhanh về trung tâm, vào lại thế thủ.',
    ],
  },
];

export function exercisesByCategory(category: TrainingCategory): TrainingExercise[] {
  return EXERCISES.filter((e) => e.category === category);
}

// ------------------------------------------------------------- weekly plan

export interface TrainingDayPlan {
  day: string;
  title: string;
  categories: TrainingCategory[];
  detail: string;
}

export const WEEKLY_PLAN: TrainingDayPlan[] = [
  {
    day: 'Buổi 1 · Thứ 2',
    title: 'Chân + di chuyển',
    categories: ['Chân & sức bật', 'Phản xạ & di chuyển'],
    detail:
      'Chọn 3 bài chân và 2 bài di chuyển, tập khoảng 30–40 phút. Đây là buổi nặng nhất tuần, nên để cách ngày đánh chính ít nhất 1 ngày.',
  },
  {
    day: 'Buổi 2 · Thứ 4',
    title: 'Tay vai + sức bền',
    categories: ['Cổ tay & vai', 'Sức bền'],
    detail:
      'Chọn 3 bài cổ tay & vai và 2 bài sức bền. Với bài dây kháng lực, làm chậm và đúng biên độ quan trọng hơn số lần.',
  },
  {
    day: 'Buổi 3 · Thứ 6',
    title: 'Tổng hợp nhẹ + giãn cơ',
    categories: ['Phản xạ & di chuyển', 'Linh hoạt & giãn cơ'],
    detail:
      'Tập di chuyển nhẹ khoảng 15 phút, rồi dành 15 phút giãn cơ với cả 5 bài linh hoạt — buổi này giúp hồi phục và sẵn sàng cho trận cuối tuần.',
  },
];

export const WEEKLY_PLAN_NOTE =
  'Ngày có trận đánh thật: chỉ cần khởi động kỹ trước trận và giãn cơ sau trận, không tập thêm bài nặng. Mỗi tuần chỉ tăng nhẹ độ khó (thêm 1 hiệp hoặc vài lần) khi thấy bài cũ đã trở nên dễ.';

// ------------------------------------------------------------ safety notes

export const TRAINING_SAFETY_NOTES: string[] = [
  'Luôn khởi động 5–10 phút trước khi tập: xoay khớp cổ chân, gối, hông, vai, cổ tay và chạy nhẹ tại chỗ cho người nóng lên.',
  'Nếu thấy đau nhói ở khớp (vai, gối, cổ tay, gân gót) thì dừng bài đó ngay. Mỏi cơ là bình thường, đau khớp thì không — nếu cơn đau kéo dài, hãy đi khám bác sĩ hoặc chuyên gia vật lý trị liệu trước khi tập tiếp.',
];
