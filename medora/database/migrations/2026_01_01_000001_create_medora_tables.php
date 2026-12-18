<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('hospitals', function (Blueprint $t) {
            $t->id('hospital_id');
            $t->string('name', 150);
            $t->string('address', 255)->nullable();
            $t->string('email_domain', 100)->unique();
            $t->string('status', 20)->default('ACTIVE'); // ACTIVE | SUSPENDED
            $t->dateTime('created_at')->useCurrent();
        });
        Schema::create('departments', function (Blueprint $t) {
            $t->id('department_id');
            $t->foreignId('hospital_id')->constrained('hospitals', 'hospital_id');
            $t->string('name', 100);
            $t->boolean('is_visible')->default(true);
            $t->dateTime('created_at')->useCurrent();
            $t->index('hospital_id');
        });
        Schema::create('roles', function (Blueprint $t) {
            $t->id('role_id');
            $t->string('name', 50)->unique();
        });
        Schema::create('permissions', function (Blueprint $t) {
            $t->id('permission_id');
            $t->string('code', 60)->unique();
            $t->string('description', 200);
        });
        Schema::create('role_permissions', function (Blueprint $t) {
            $t->foreignId('role_id')->constrained('roles', 'role_id');
            $t->foreignId('permission_id')->constrained('permissions', 'permission_id');
            $t->primary(['role_id', 'permission_id']);
        });
        Schema::create('users', function (Blueprint $t) {
            $t->id('user_id');
            $t->foreignId('hospital_id')->nullable()->constrained('hospitals', 'hospital_id');
            $t->foreignId('role_id')->constrained('roles', 'role_id');
            $t->string('full_name', 120);
            $t->string('email', 150)->unique();
            $t->string('password_hash', 255);
            $t->boolean('is_active')->default(true);
            $t->unsignedInteger('failed_attempts')->default(0);
            $t->dateTime('locked_until')->nullable();
            $t->dateTime('last_login_at')->nullable();
            $t->dateTime('created_at')->useCurrent();
            $t->index('hospital_id');
        });
        Schema::create('user_permissions', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained('users', 'user_id');
            $t->foreignId('permission_id')->constrained('permissions', 'permission_id');
            $t->boolean('is_granted');
            $t->primary(['user_id', 'permission_id']);
        });
        Schema::create('notifications', function (Blueprint $t) {
            $t->id('notification_id');
            $t->foreignId('hospital_id')->constrained('hospitals', 'hospital_id');
            $t->foreignId('user_id')->nullable()->constrained('users', 'user_id');
            $t->string('type', 40);
            $t->string('message', 500);
            $t->boolean('is_read')->default(false);
            $t->dateTime('created_at')->useCurrent();
            $t->index(['hospital_id', 'user_id']);
        });
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id('log_id');
            $t->foreignId('user_id')->nullable()->constrained('users', 'user_id');
            $t->foreignId('hospital_id')->nullable()->constrained('hospitals', 'hospital_id');
            $t->string('action', 60);
            $t->string('entity', 60)->nullable();
            $t->string('ip_address', 45)->nullable();
            $t->dateTime('created_at')->useCurrent();
            $t->index('created_at');
        });
        Schema::create('items', function (Blueprint $t) {
            $t->id('item_id');
            $t->foreignId('hospital_id')->constrained('hospitals', 'hospital_id');
            $t->string('name', 150);
            $t->string('barcode', 60);
            $t->string('category', 60)->nullable();
            $t->string('unit', 30)->default('box');
            $t->unsignedInteger('min_threshold')->default(0);
            $t->boolean('is_emergency')->default(false);
            $t->dateTime('created_at')->useCurrent();
            $t->unique(['hospital_id', 'barcode']);
            $t->index('barcode');
        });
        Schema::create('donation_shipments', function (Blueprint $t) {
            $t->id('donation_id');
            $t->foreignId('hospital_id')->constrained('hospitals', 'hospital_id');
            $t->foreignId('received_by')->constrained('users', 'user_id');
            $t->string('donor_organization', 150);
            $t->date('arrival_date');
            $t->string('status', 20)->default('PENDING'); // PENDING | CONFIRMED | REJECTED
            $t->dateTime('confirmed_at')->nullable();
            $t->index('hospital_id');
        });
        Schema::create('donation_items', function (Blueprint $t) {
            $t->id('donation_item_id');
            $t->foreignId('donation_id')->constrained('donation_shipments', 'donation_id');
            $t->foreignId('item_id')->constrained('items', 'item_id');
            $t->string('batch_number', 60);
            $t->unsignedInteger('quantity');
            $t->date('expiry_date');
        });
        Schema::create('batches', function (Blueprint $t) {
            $t->id('batch_id');
            $t->foreignId('item_id')->constrained('items', 'item_id');
            $t->foreignId('donation_id')->nullable()->constrained('donation_shipments', 'donation_id');
            $t->string('batch_number', 60);
            $t->date('expiry_date');
            $t->string('source_type', 20)->default('PURCHASE'); // PURCHASE | DONATION
            $t->date('received_date');
            $t->index('expiry_date');
        });
        Schema::create('department_stock', function (Blueprint $t) {
            $t->id('stock_id');
            $t->foreignId('department_id')->constrained('departments', 'department_id');
            $t->foreignId('batch_id')->constrained('batches', 'batch_id');
            $t->unsignedInteger('quantity')->default(0); // never negative
            $t->unique(['department_id', 'batch_id']);
        });
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id('movement_id');
            $t->foreignId('hospital_id')->constrained('hospitals', 'hospital_id');
            $t->foreignId('user_id')->constrained('users', 'user_id');
            $t->foreignId('item_id')->constrained('items', 'item_id');
            $t->foreignId('batch_id')->constrained('batches', 'batch_id');
            $t->foreignId('source_department_id')->nullable()->constrained('departments', 'department_id');
            $t->foreignId('destination_department_id')->nullable()->constrained('departments', 'department_id');
            $t->string('movement_type', 20); // RECEIVE DISPENSE EMERGENCY TRANSFER ADJUST
            $t->unsignedInteger('quantity');
            $t->char('client_uuid', 36)->nullable()->unique();
            $t->dateTime('created_at')->useCurrent();
            $t->index('hospital_id');
            $t->index('created_at');
        });
        Schema::create('inter_hospital_requests', function (Blueprint $t) {
            $t->id('request_id');
            $t->foreignId('requesting_hospital_id')->constrained('hospitals', 'hospital_id');
            $t->foreignId('item_id')->constrained('items', 'item_id');
            $t->foreignId('created_by')->constrained('users', 'user_id');
            $t->unsignedInteger('quantity');
            $t->string('urgency', 20)->default('NORMAL');
            $t->string('status', 20)->default('OPEN'); // OPEN ACCEPTED CLOSED
            $t->dateTime('created_at')->useCurrent();
        });
        Schema::create('request_responses', function (Blueprint $t) {
            $t->id('response_id');
            $t->foreignId('request_id')->constrained('inter_hospital_requests', 'request_id');
            $t->foreignId('responding_hospital_id')->constrained('hospitals', 'hospital_id');
            $t->foreignId('responded_by')->constrained('users', 'user_id');
            $t->string('decision', 20); // ACCEPTED | DECLINED
            $t->unsignedInteger('quantity_offered')->default(0);
            $t->dateTime('responded_at')->useCurrent();
        });
    }
    public function down(): void
    {
        foreach (['request_responses','inter_hospital_requests','stock_movements','department_stock','batches','donation_items','donation_shipments','items','audit_logs','notifications','user_permissions','users','role_permissions','permissions','roles','departments','hospitals'] as $tbl) Schema::dropIfExists($tbl);
    }
};
