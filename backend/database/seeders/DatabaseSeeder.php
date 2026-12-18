<?php
namespace Database\Seeders;

use App\Models\{Hospital,Department,Role,Permission,User,Item};
use App\Services\StockService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\{DB,Hash,Auth};

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $perms = [
            'HOSPITAL_MANAGE' => 'إدارة المستشفيات والمنصة', 'USER_MANAGE' => 'إدارة المستخدمين والصلاحيات', 'DEPARTMENT_MANAGE' => 'إدارة الأقسام',
            'INVENTORY_VIEW' => 'عرض المخزون والبحث', 'INVENTORY_EDIT' => 'إضافة وتعديل الأصناف', 'DISPENSE' => 'صرف إلى قسم',
            'EMERGENCY_DISPENSE' => 'الصرف الطارئ', 'DONATION_MANAGE' => 'إدارة التبرعات', 'EXCHANGE_REQUEST' => 'إرسال طلب تبادل',
            'EXCHANGE_RESPOND' => 'الرد على طلبات التبادل', 'MOVEMENT_LOG_VIEW' => 'سجل حركة المخزون', 'REPORT_VIEW' => 'التقارير', 'AUDIT_VIEW' => 'سجل التدقيق'];
        foreach ($perms as $c => $d) Permission::firstOrCreate(['code' => $c], ['description' => $d]);
        $all = array_keys($perms); $ops = ['INVENTORY_VIEW','INVENTORY_EDIT','DISPENSE','EMERGENCY_DISPENSE','DONATION_MANAGE','EXCHANGE_REQUEST','EXCHANGE_RESPOND','MOVEMENT_LOG_VIEW','REPORT_VIEW'];
        $matrix = [
            'Platform Administrator' => ['HOSPITAL_MANAGE'],
            'Hospital Administrator' => array_merge(['USER_MANAGE','DEPARTMENT_MANAGE','AUDIT_VIEW'], $ops),
            'Inventory Manager' => $ops,
            'Pharmacist' => ['INVENTORY_VIEW','DISPENSE','EMERGENCY_DISPENSE','EXCHANGE_REQUEST'],
            'Medical Staff' => ['INVENTORY_VIEW','EMERGENCY_DISPENSE'],
        ];
        foreach ($matrix as $name => $codes) {
            $role = Role::firstOrCreate(['name' => $name]);
            $role->permissions()->sync(Permission::whereIn('code', $codes)->pluck('permission_id'));
        }
        $pw = Hash::make('Medora@2027');
        $rid = fn ($n) => Role::where('name', $n)->value('role_id');
        User::firstOrCreate(['email' => 'admin@medora.ps'], ['hospital_id' => null, 'role_id' => $rid('Platform Administrator'), 'full_name' => 'مدير المنصة', 'password_hash' => $pw]);

        // two sample hospitals for multi-tenant tests (Stage 3 plan)
        foreach ([['مجمع الشفاء الطبي', 'shifa.ps', 'shifa'], ['مستشفى الأقصى', 'aqsa.ps', 'aqsa']] as [$name, $dom, $k]) {
            $h = Hospital::firstOrCreate(['email_domain' => $dom], ['name' => $name, 'address' => 'قطاع غزة']);
            foreach (['Hospital Administrator' => 'admin', 'Inventory Manager' => 'store', 'Pharmacist' => 'pharma', 'Medical Staff' => 'nurse'] as $role => $u)
                User::firstOrCreate(['email' => "$u@$dom"], ['hospital_id' => $h->hospital_id, 'role_id' => $rid($role), 'full_name' => "$u $k", 'password_hash' => $pw]);
            $deps = collect(['الطوارئ', 'غرف العمليات', 'الصيدلية المركزية', 'غسيل الكلى'])->map(fn ($n) => Department::withoutGlobalScopes()->firstOrCreate(['hospital_id' => $h->hospital_id, 'name' => $n]));
            Auth::login(User::where('email', "store@$dom")->first());
            foreach ([['Paracetamol 500mg', '6221001', 'أدوية', 50, true], ['Adrenaline 1mg', '6221002', 'أدوية', 20, true], ['Gauze pads', '6221003', 'مستلزمات', 100, false]] as [$n, $bc, $cat, $min, $em]) {
                $item = Item::firstOrCreate(['hospital_id' => $h->hospital_id, 'barcode' => $bc], ['name' => $n, 'category' => $cat, 'unit' => 'box', 'min_threshold' => $min, 'is_emergency' => $em]);
                if (!DB::table('batches')->where('item_id', $item->item_id)->exists()) {
                    app(StockService::class)->receive(Auth::user(), $item, $deps[0]->department_id, 80, 'B-' . $bc . '-1', now()->addMonths(3)->toDateString());
                    app(StockService::class)->receive(Auth::user(), $item, $deps[0]->department_id, 120, 'B-' . $bc . '-2', now()->addMonths(12)->toDateString());
                }
            }
            Auth::logout();
        }
    }
}
