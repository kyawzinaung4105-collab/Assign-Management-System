export const PLANNER_START_DATE = '2027-01-01';

// Weekend သည် အလုပ်အမျိုးအစားအမည်တစ်ခုသာဖြစ်ပြီး စနေ/တနင်္ဂနွေကို ဆိုလိုခြင်းမဟုတ်ပါ။
// ပြက္ခဒိန်ပိတ်ရက်အဖြစ် အများပြည်သူရုံးပိတ်ရက် သို့မဟုတ် အလုပ်မလုပ်မည့် weekend ဖြစ်မှ ပိတ်သည်။
export const PLANNER_POLICY = {
  oneAssignmentPerEmployeePerDate: true,
  weekendIsAssignable: true,
  fullDayLeaveIsUnavailable: true,
  preserveManualAssignments: true,
} as const;
