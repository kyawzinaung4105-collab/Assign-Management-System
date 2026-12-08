const LEAVE_CATEGORY_LABELS: Record<string, string> = {
  'Casual Leave': 'ကိုယ်ရေးကိုယ်တာခွင့်',
  'Annual Leave': 'နှစ်ပတ်လည်ခွင့်',
  'Medical Leave': 'ဆေးခွင့်',
  'Exam Leave': 'စာမေးပွဲဖြေခွင့်',
  'Unpaid Leave': 'လစာမဲ့ခွင့်',
  Leave: 'ခွင့်',
};

const EXIT_REASON_LABELS: Record<string, string> = {
  Resign: 'မိမိဆန္ဒဖြင့် အလုပ်ထွက်',
  Absconded: 'အကြောင်းမကြားဘဲ အလုပ်ပျက်',
  'Urgent Resign': 'အရေးပေါ် အလုပ်ထွက်',
};

export function leaveCategoryLabel(value: string): string {
  return LEAVE_CATEGORY_LABELS[value] ?? value;
}

export function exitReasonLabel(value: string): string {
  return EXIT_REASON_LABELS[value] ?? value;
}
