// Arabic labels and the default permissions of each role (must match the seeder on the back end).
export const L = {
  status: { ok: 'سليم', low: 'منخفض', near_expiry: 'قريب الانتهاء', expired: 'منتهي' },
  move: { RECEIVE: 'استلام', DISPENSE: 'صرف', EMERGENCY: 'طوارئ', TRANSFER: 'نقل', ADJUST: 'تعديل' },
  don: { PENDING: 'بانتظار التأكيد', CONFIRMED: 'مؤكدة', REJECTED: 'مرفوضة' },
  urg: { NORMAL: 'عادي', HIGH: 'عاجل', CRITICAL: 'حرج' },
  role: { 'Platform Administrator': 'مدير المنصة', 'Hospital Administrator': 'مدير المستشفى', 'Inventory Manager': 'مسؤول المخزون', Pharmacist: 'صيدلاني', 'Medical Staff': 'كادر طبي' },
  perm: { USER_MANAGE: 'إدارة المستخدمين', DEPARTMENT_MANAGE: 'إدارة الأقسام', INVENTORY_VIEW: 'عرض الجرد', INVENTORY_EDIT: 'تعديل الجرد', DISPENSE: 'الصرف', EMERGENCY_DISPENSE: 'صرف الطوارئ', DONATION_MANAGE: 'التبرعات', EXCHANGE_REQUEST: 'إرسال طلبات تبادل', EXCHANGE_RESPOND: 'الرد على طلبات التبادل', MOVEMENT_LOG_VIEW: 'سجل الحركة', REPORT_VIEW: 'التقارير', AUDIT_VIEW: 'سجل التدقيق' },
};
export const ROLE_DEFAULTS = {
  'Hospital Administrator': ['USER_MANAGE', 'DEPARTMENT_MANAGE', 'AUDIT_VIEW', 'INVENTORY_VIEW', 'INVENTORY_EDIT', 'DISPENSE', 'EMERGENCY_DISPENSE', 'DONATION_MANAGE', 'EXCHANGE_REQUEST', 'EXCHANGE_RESPOND', 'MOVEMENT_LOG_VIEW', 'REPORT_VIEW'],
  'Inventory Manager': ['INVENTORY_VIEW', 'INVENTORY_EDIT', 'DISPENSE', 'EMERGENCY_DISPENSE', 'DONATION_MANAGE', 'EXCHANGE_REQUEST', 'EXCHANGE_RESPOND', 'MOVEMENT_LOG_VIEW', 'REPORT_VIEW'],
  Pharmacist: ['INVENTORY_VIEW', 'DISPENSE', 'EMERGENCY_DISPENSE', 'EXCHANGE_REQUEST'],
  'Medical Staff': ['INVENTORY_VIEW', 'EMERGENCY_DISPENSE'],
};
