<?php
namespace Tests\Feature;

use App\Models\{Department,Item,User,Hospital};
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

/** Second suite: exports, receiving, audit, platform, users, departments, exchange, notifications, import. */
class MedoraExtraTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void { parent::setUp(); $this->seed(DatabaseSeeder::class); }

    private function as(string $email): static { return $this->actingAs(User::where('email', $email)->first()); }
    private function itemOf(string $dom, string $bc = '6221001'): array {
        $h = Hospital::where('email_domain', $dom)->first();
        $item = Item::withoutGlobalScopes()->where(['hospital_id' => $h->hospital_id, 'barcode' => $bc])->first();
        $dep = Department::withoutGlobalScopes()->where(['hospital_id' => $h->hospital_id, 'name' => 'الطوارئ'])->first();
        return [$item, $dep];
    }
    private function bytes($res): string
    {
        $b = $res->baseResponse;
        return $b instanceof \Symfony\Component\HttpFoundation\BinaryFileResponse ? file_get_contents($b->getFile()->getPathname()) : $res->streamedContent();
    }

    public function test_ping_is_public(): void
    {
        $this->getJson('/api/ping')->assertOk()->assertJsonPath('ok', true);
    }

    public function test_reports_export_to_csv_xlsx_and_printable_html(): void   // FR-33, FR-34
    {
        $csv = $this->as('admin@shifa.ps')->get('/api/reports/stock?format=csv')->assertOk();
        $this->assertStringContainsString('Paracetamol 500mg', $this->bytes($csv));

        $x = $this->as('admin@shifa.ps')->get('/api/reports/stock?format=xlsx')->assertOk();
        $this->assertStringStartsWith('PK', $this->bytes($x));           // a real zip/xlsx container
        $this->assertStringContainsString('spreadsheetml', $x->headers->get('Content-Type'));

        $h = $this->as('admin@shifa.ps')->get('/api/reports/stock?format=html')->assertOk();
        $this->assertStringContainsString('dir="rtl"', $h->getContent());
        $this->assertStringContainsString('Adrenaline 1mg', $h->getContent());

        $this->as('admin@shifa.ps')->getJson('/api/reports/stock')->assertJsonStructure(['columns', 'rows']);
        $this->as('admin@shifa.ps')->get('/api/reports/unknown')->assertNotFound();
    }

    public function test_report_types_expiry_low_stock_and_donations_by_donor(): void
    {
        [$item, $dep] = $this->itemOf('shifa.ps', '6221003');
        $id = $this->as('store@shifa.ps')->postJson('/api/donations', ['donor_organization' => 'WHO', 'arrival_date' => now()->toDateString(), 'lines' => [
            ['item_id' => $item->item_id, 'batch_number' => 'W-1', 'quantity' => 40, 'expiry_date' => now()->addDays(10)->toDateString()]]])->json('donation_id');
        $this->as('store@shifa.ps')->postJson("/api/donations/$id/confirm", ['department_id' => $dep->department_id])->assertOk();

        $by = $this->as('admin@shifa.ps')->getJson('/api/reports/donations-by-donor')->assertOk()->json('rows');
        $this->assertSame([['WHO', 'Gauze pads', 40, 1]], $by);

        $exp = $this->as('admin@shifa.ps')->getJson('/api/reports/expiry')->json('rows');
        $this->assertTrue(collect($exp)->contains(fn ($r) => $r[1] === 'W-1' && $r[3] <= 10));

        $item->update(['min_threshold' => 5000]);
        $low = $this->as('admin@shifa.ps')->getJson('/api/reports/low-stock')->json('rows');
        $this->assertTrue(collect($low)->contains(fn ($r) => $r[0] === 'Gauze pads' && $r[3] > 0));
        $this->as('admin@shifa.ps')->getJson('/api/reports/expired')->assertOk();
        $this->as('admin@shifa.ps')->getJson('/api/reports/movements?type=RECEIVE')->assertOk();
    }

    public function test_inventory_export_xlsx_and_default_csv(): void   // FR-22
    {
        $this->assertStringStartsWith('PK', $this->bytes($this->as('store@shifa.ps')->get('/api/inventory-export?format=xlsx')->assertOk()));
        $this->assertStringContainsString('6221001', $this->bytes($this->as('store@shifa.ps')->get('/api/inventory-export')->assertOk()));
    }

    public function test_receive_supplies_adds_stock_and_validates(): void   // FR-21
    {
        [$item, $dep] = $this->itemOf('shifa.ps');
        $res = $this->as('store@shifa.ps')->postJson("/api/inventory/{$item->item_id}/receive", [
            'department_id' => $dep->department_id, 'quantity' => 25, 'batch_number' => 'NEW-1', 'expiry_date' => now()->addMonths(6)->toDateString()])->assertCreated();
        $this->assertSame(225, $res->json('quantity'));
        $this->assertDatabaseHas('stock_movements', ['item_id' => $item->item_id, 'movement_type' => 'RECEIVE', 'quantity' => 25]);
        $this->as('store@shifa.ps')->postJson("/api/inventory/{$item->item_id}/receive", [
            'department_id' => $dep->department_id, 'quantity' => 5, 'batch_number' => 'OLD', 'expiry_date' => now()->subDay()->toDateString()])->assertStatus(422);
        $this->as('pharma@shifa.ps')->postJson("/api/inventory/{$item->item_id}/receive", [])->assertForbidden();
        [$b] = $this->itemOf('aqsa.ps');
        $this->as('store@shifa.ps')->postJson("/api/inventory/{$b->item_id}/receive", [
            'department_id' => $dep->department_id, 'quantity' => 5, 'batch_number' => 'X', 'expiry_date' => now()->addYear()->toDateString()])->assertNotFound();
    }

    public function test_search_by_department_name_and_fefo_warning_fields(): void   // FR-17, FR-28
    {
        [$item, $dep] = $this->itemOf('shifa.ps');
        $hits = $this->as('nurse@shifa.ps')->getJson('/api/inventory?q=' . urlencode('الطوارئ'))->assertOk()->json();
        $this->assertCount(3, $hits);
        $this->assertCount(0, $this->as('nurse@shifa.ps')->getJson('/api/inventory?q=' . urlencode('غسيل'))->json());
        $b = $this->as('pharma@shifa.ps')->getJson("/api/dispense/batches?item_id={$item->item_id}&department_id={$dep->department_id}")->json();
        $this->assertArrayHasKey('days_left', $b[0]);
        $this->assertArrayHasKey('expiring_soon', $b[0]);
        $this->assertLessThanOrEqual($b[1]['days_left'], $b[0]['days_left']);   // earliest first
        [$other] = $this->itemOf('aqsa.ps'); $odep = Department::withoutGlobalScopes()->where('hospital_id', Hospital::where('email_domain', 'aqsa.ps')->value('hospital_id'))->first();
        $this->as('pharma@shifa.ps')->getJson("/api/dispense/batches?item_id={$item->item_id}&department_id={$odep->department_id}")->assertNotFound();
    }

    public function test_audit_log_is_for_administrators_only_and_exports(): void   // FR-31
    {
        $this->as('store@shifa.ps')->postJson('/api/inventory', ['name' => 'Z', 'barcode' => '999'])->assertCreated();
        $this->as('store@shifa.ps')->getJson('/api/audit')->assertForbidden();
        $rows = $this->as('admin@shifa.ps')->getJson('/api/audit')->assertOk()->json('data');
        $this->assertTrue(collect($rows)->contains('action', 'ITEM_CREATED'));
        $this->assertTrue(collect($this->as('admin@aqsa.ps')->getJson('/api/audit')->json('data'))->doesntContain('action', 'ITEM_CREATED'));  // other hospital's log is separate
        $this->assertStringStartsWith('PK', $this->bytes($this->as('admin@shifa.ps')->get('/api/audit?format=xlsx')->assertOk()));
    }

    public function test_movement_log_filters_and_export(): void   // FR-31, FR-32
    {
        [$item, $dep] = $this->itemOf('shifa.ps');
        $this->as('pharma@shifa.ps')->postJson('/api/dispense', ['item_id' => $item->item_id, 'department_id' => $dep->department_id, 'quantity' => 5])->assertCreated();
        $log = $this->as('store@shifa.ps')->getJson('/api/movements?type=DISPENSE')->assertOk()->json('data');
        $this->assertCount(1, $log);
        $this->assertStringContainsString('Paracetamol', $this->as('store@shifa.ps')->get('/api/movements?format=html')->getContent());
        $this->as('nurse@shifa.ps')->getJson('/api/movements')->assertForbidden();
    }

    public function test_platform_admin_creates_edits_and_suspends_hospitals(): void   // FR-06, FR-07
    {
        $p = $this->as('admin@medora.ps');
        $res = $p->postJson('/api/platform/hospitals', ['name' => 'مستشفى الأمل', 'address' => 'غزة', 'email_domain' => 'amal.ps',
            'admin_name' => 'مدير الأمل', 'admin_email' => 'admin@amal.ps', 'admin_password' => 'Medora@2027'])->assertCreated();
        $id = $res->json('hospital_id');
        $this->as('admin@medora.ps')->postJson('/api/platform/hospitals', ['name' => 'Bad', 'email_domain' => 'bad.ps',
            'admin_name' => 'x', 'admin_email' => 'x@other.ps', 'admin_password' => 'Medora@2027'])->assertStatus(422);
        $this->as('admin@medora.ps')->patchJson("/api/platform/hospitals/$id", ['name' => 'مستشفى الأمل الجديد'])->assertOk()->assertJsonPath('name', 'مستشفى الأمل الجديد');
        $this->assertSame('amal.ps', Hospital::find($id)->email_domain);          // domain does not change
        $this->postJson('/api/auth/login', ['email' => 'admin@amal.ps', 'password' => 'Medora@2027'])->assertOk();
        $this->as('admin@medora.ps')->patchJson("/api/platform/hospitals/$id/status", ['status' => 'SUSPENDED'])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'admin@amal.ps', 'password' => 'Medora@2027'])->assertStatus(422);   // suspended => cannot log in
        $this->as('admin@shifa.ps')->getJson('/api/platform/hospitals')->assertForbidden();
    }

    public function test_hospital_admin_manages_staff_departments_and_permissions(): void   // FR-08..FR-10
    {
        $a = fn () => $this->as('admin@shifa.ps');
        $a()->postJson('/api/users', ['full_name' => 'ممرضة جديدة', 'email' => 'n2@shifa.ps', 'password' => 'Medora@2027', 'role' => 'Medical Staff'])->assertCreated();
        $a()->postJson('/api/users', ['full_name' => 'X', 'email' => 'x@other.ps', 'password' => 'Medora@2027', 'role' => 'Pharmacist'])->assertStatus(422);
        $id = User::where('email', 'n2@shifa.ps')->value('user_id');
        $this->as('admin@aqsa.ps')->patchJson("/api/users/$id", ['is_active' => false])->assertNotFound();   // other hospital cannot touch
        $a()->putJson("/api/users/$id/permissions", ['grants' => ['DISPENSE'], 'revokes' => ['EMERGENCY_DISPENSE']])->assertOk();
        $this->as('n2@shifa.ps')->getJson('/api/dispense/batches?item_id=1&department_id=1')->assertStatus(200);   // granted DISPENSE
        $this->as('n2@shifa.ps')->postJson('/api/emergency/dispense', [])->assertForbidden();                   // revoked
        $a()->putJson("/api/users/$id/permissions", ['grants' => ['HOSPITAL_MANAGE']])->assertOk();
        $this->as('n2@shifa.ps')->getJson('/api/platform/hospitals')->assertForbidden();                        // platform right can never be granted
        $a()->patchJson("/api/users/$id", ['is_active' => false])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'n2@shifa.ps', 'password' => 'Medora@2027'])->assertStatus(422);
        $me = User::where('email', 'admin@shifa.ps')->value('user_id');
        $a()->patchJson("/api/users/$me", ['is_active' => false])->assertStatus(422);                            // cannot deactivate self

        $dep = $a()->postJson('/api/departments', ['name' => 'قسم جديد'])->assertCreated()->json('department_id');
        $a()->patchJson("/api/departments/$dep", ['is_visible' => false])->assertOk();
        $names = collect($a()->getJson('/api/departments')->json())->pluck('name');
        $this->assertFalse($names->contains('قسم جديد'));
        $this->assertTrue(collect($a()->getJson('/api/departments?all=1')->json())->pluck('name')->contains('قسم جديد'));
    }

    public function test_exchange_respond_flow_and_notifications(): void   // FR-29, FR-30, FR-13
    {
        [$item] = $this->itemOf('shifa.ps');
        $rid = $this->as('pharma@shifa.ps')->postJson('/api/exchange', ['item_id' => $item->item_id, 'quantity' => 30, 'urgency' => 'CRITICAL'])->assertCreated()->json('request_id');
        $inc = $this->as('admin@aqsa.ps')->getJson('/api/exchange')->assertOk()->json('incoming');
        $this->assertSame($rid, $inc[0]['request_id']);
        $this->as('admin@shifa.ps')->postJson("/api/exchange/$rid/respond", ['decision' => 'ACCEPTED', 'quantity_offered' => 5])->assertNotFound();   // own request
        $this->as('admin@aqsa.ps')->postJson("/api/exchange/$rid/respond", ['decision' => 'ACCEPTED', 'quantity_offered' => 20])->assertCreated();
        $this->as('pharma@shifa.ps')->getJson('/api/notifications')->assertJsonFragment(['type' => 'EXCHANGE_ANSWER']);
        $this->as('admin@aqsa.ps')->postJson("/api/exchange/$rid/respond", ['decision' => 'DECLINED'])->assertNotFound();   // already answered
        $n = $this->as('admin@aqsa.ps')->getJson('/api/notifications')->json();
        $this->as('admin@aqsa.ps')->postJson('/api/notifications/read-all')->assertOk();
        $this->assertTrue(collect($this->as('admin@aqsa.ps')->getJson('/api/notifications')->json())->every(fn ($x) => $x['is_read']));
    }

    public function test_import_items_from_csv_and_skip_duplicates(): void   // FR-22
    {
        $csv = "name,barcode,category,unit,min_threshold,is_emergency\nIbuprofen,880001,أدوية,box,30,0\nDup,6221001,أدوية,box,1,0\n,,x,box,1,0\n";
        $file = UploadedFile::fake()->createWithContent('items.csv', $csv);
        $res = $this->as('store@shifa.ps')->post('/api/inventory/import', ['file' => $file], ['Accept' => 'application/json'])->assertOk();
        $this->assertSame(1, $res->json('imported'));
        $this->assertCount(2, $res->json('skipped'));
        $this->assertDatabaseHas('items', ['barcode' => '880001']);
    }

    public function test_dashboard_and_emergency_list_and_barcode_lookup(): void   // FR-11, FR-12, FR-23, FR-24
    {
        $d = $this->as('nurse@shifa.ps')->getJson('/api/dashboard')->assertOk();
        $this->assertSame(3, $d->json('total_items'));
        $em = $this->as('nurse@shifa.ps')->getJson('/api/emergency/items')->assertOk()->json();
        $this->assertCount(2, $em);                                     // Paracetamol + Adrenaline are emergency items
        $this->as('nurse@shifa.ps')->getJson('/api/inventory/barcode/6221002')->assertOk()->assertJsonPath('item.name', 'Adrenaline 1mg');
        $this->as('nurse@shifa.ps')->getJson('/api/inventory/barcode/000')->assertNotFound();
    }
}
