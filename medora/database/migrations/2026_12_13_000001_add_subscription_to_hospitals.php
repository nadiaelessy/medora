<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Subscription end date per hospital. NULL = no expiry (open subscription). */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('hospitals', 'subscription_ends_at')) {
            Schema::table('hospitals', function (Blueprint $t) { $t->date('subscription_ends_at')->nullable()->after('status'); });
        }
    }
    public function down(): void
    {
        Schema::table('hospitals', function (Blueprint $t) { $t->dropColumn('subscription_ends_at'); });
    }
};
