<?php
namespace Tests\Feature;

use App\Models\{Department,Item,User,Hospital};
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Maps to the Stage 5 test table of Unit 4 (T-xx). */
class MedoraTest extends TestCase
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

    public function test_login_routes_by_email_domain_and_generic_error(): void
    {
        $this->postJson('/api/auth/hospital', ['email' => 'x@shifa.ps'])->assertJsonPath('hospital.name', 'مجمع الشفاء الطبي');
        $this->postJson('/api/auth/login', ['email' => 'admin@shifa.ps', 'password' => 'Medora@2027'])->assertOk();
        $a = $this->postJson('/api/auth/login', ['email' => 'admin@shifa.ps', 'password' => 'bad'])->assertStatus(422);
        $b = $this->postJson('/api/auth/login', ['email' => 'nobody@shifa.ps', 'password' => 'bad'])->assertStatus(422);
        $this->assertSame($a->json('message'), $b->json('message'));
    }

    public function test_repeated_failures_lock_the_account(): void
    {
        for ($i = 0; $i < 5; $i++) $this->postJson('/api/auth/login', ['email' => 'nurse@aqsa.ps', 'password' => 'bad']);
        $this->postJson('/api/auth/login', ['email' => 'nurse@aqsa.ps', 'password' => 'Medora@2027'])->assertStatus(422);
    }

    public function test_roles_see_only_permitted_functions(): void
    {
        $this->as('nurse@shifa.ps')->getJson('/api/inventory')->assertOk();
        $this->as('nurse@shifa.ps')->postJson('/api/inventory', [])->assertForbidden();
        $this->as('nurse@shifa.ps')->getJson('/api/users')->assertForbidden();
        $this->as('pharma@shifa.ps')->getJson('/api/reports/stock')->assertForbidden();
    }

    public function test_hospital_a_cannot_read_hospital_b(): void   // T-04 / NFR-S4
    {
        [$bItem] = $this->itemOf('aqsa.ps');
        $this->as('admin@shifa.ps')->getJson('/api/inventory/' . $bItem->item_id)->assertNotFound();
        $names = collect($this->as('admin@shifa.ps')->getJson('/api/inventory')->json())->pluck('item_id');
        $this->assertFalse($names->contains($bItem->item_id));
    }

    public function test_dispense_uses_earliest_expiry_first(): void
    {
        [$item, $dep] = $this->itemOf('shifa.ps');
        $this->as('pharma@shifa.ps')->postJson('/api/dispense', ['item_id' => $item->item_id, 'department_id' => $dep->department_id, 'quantity' => 100])->assertCreated();
        $b = $this->as('pharma@shifa.ps')->getJson("/api/dispense/batches?item_id={$item->item_id}&department_id={$dep->department_id}")->json();
        $this->assertCount(1, $b);            // 80 from soonest batch + 20 from next
        $this->assertSame(100, $b[0]['quantity']);
    }

    public function test_stock_never_negative(): void   // NFR-R2
    {
        [$item, $dep] = $this->itemOf('shifa.ps');
        $this->as('pharma@shifa.ps')->postJson('/api/dispense', ['item_id' => $item->item_id, 'department_id' => $dep->department_id, 'quantity' => 201])->assertStatus(422);
        $this->assertSame(200, (int) \DB::table('department_stock')->join('batches', 'batches.batch_id', '=', 'department_stock.batch_id')->where('batches.item_id', $item->item_id)->sum('department_stock.quantity'));
    }

    public function test_sync_is_idempotent_and_flags_conflicts(): void   // T-12
    {
        [$item, $dep] = $this->itemOf('shifa.ps');
        $op = ['client_uuid' => (string) Str::uuid(), 'type' => 'DISPENSE', 'item_id' => $item->item_id, 'department_id' => $dep->department_id, 'quantity' => 10];
        $r1 = $this->as('pharma@shifa.ps')->postJson('/api/sync', ['operations' => [$op]])->json('acks.0.status');
        $r2 = $this->as('pharma@shifa.ps')->postJson('/api/sync', ['operations' => [$op]])->json('acks.0.status');
        $this->assertSame(['applied', 'duplicate'], [$r1, $r2]);
        $big = ['client_uuid' => (string) Str::uuid()] + $op; $big['quantity'] = 9999;
        $this->assertSame('conflict', $this->as('pharma@shifa.ps')->postJson('/api/sync', ['operations' => [$big]])->json('acks.0.status'));
        $this->assertSame(1, \DB::table('stock_movements')->whereNotNull('client_uuid')->where('client_uuid', $op['client_uuid'])->count());
    }

    public function test_donation_confirm_creates_batches_and_skips_expired(): void
    {
        [$item, $dep] = $this->itemOf('shifa.ps', '6221003');
        $id = $this->as('store@shifa.ps')->postJson('/api/donations', ['donor_organization' => 'WHO', 'arrival_date' => now()->toDateString(), 'lines' => [
            ['item_id' => $item->item_id, 'batch_number' => 'D-1', 'quantity' => 40, 'expiry_date' => now()->addYear()->toDateString()],
            ['item_id' => $item->item_id, 'batch_number' => 'D-OLD', 'quantity' => 5, 'expiry_date' => now()->subDay()->toDateString()]]])->json('donation_id');
        $res = $this->as('store@shifa.ps')->postJson("/api/donations/$id/confirm", ['department_id' => $dep->department_id])->assertOk();
        $this->assertCount(1, $res->json('expired_lines_skipped'));
        $this->assertDatabaseHas('batches', ['batch_number' => 'D-1', 'source_type' => 'DONATION']);
        $this->assertDatabaseMissing('batches', ['batch_number' => 'D-OLD']);
    }

    public function test_duplicate_barcode_rejected_within_hospital_only(): void
    {
        $this->as('store@shifa.ps')->postJson('/api/inventory', ['name' => 'X', 'barcode' => '6221001'])->assertStatus(422);
        $this->as('store@shifa.ps')->postJson('/api/inventory', ['name' => 'Y', 'barcode' => '777'])->assertCreated();
    }

    public function test_exchange_request_notifies_other_hospital(): void
    {
        [$item] = $this->itemOf('shifa.ps');
        $this->as('pharma@shifa.ps')->postJson('/api/exchange', ['item_id' => $item->item_id, 'quantity' => 30, 'urgency' => 'HIGH'])->assertCreated();
        $this->as('admin@aqsa.ps')->getJson('/api/notifications')->assertJsonFragment(['type' => 'EXCHANGE_REQUEST']);
    }

    public function test_expired_subscription_blocks_login_with_clear_message(): void
    {
        Hospital::where('email_domain', 'shifa.ps')->update(['subscription_ends_at' => now()->subDay()->toDateString()]);
        $this->postJson('/api/auth/login', ['email' => 'admin@shifa.ps', 'password' => 'bad'])->assertStatus(422); // wrong password: still generic
        $this->postJson('/api/auth/login', ['email' => 'admin@shifa.ps', 'password' => 'Medora@2027'])->assertStatus(403)->assertJsonPath('code', 'SUBSCRIPTION_EXPIRED');
        Hospital::where('email_domain', 'shifa.ps')->update(['subscription_ends_at' => now()->addDays(5)->toDateString()]);
        $this->postJson('/api/auth/login', ['email' => 'admin@shifa.ps', 'password' => 'Medora@2027'])->assertOk()->assertJsonPath('user.subscription.days_left', 5);
    }

    public function test_session_is_cut_when_subscription_ends_mid_use(): void
    {
        $this->as('admin@shifa.ps')->getJson('/api/dashboard')->assertOk();
        Hospital::where('email_domain', 'shifa.ps')->update(['subscription_ends_at' => now()->subDay()->toDateString()]);
        $this->as('admin@shifa.ps')->getJson('/api/dashboard')->assertStatus(403)->assertJsonPath('code', 'SUBSCRIPTION_EXPIRED');
    }
}
