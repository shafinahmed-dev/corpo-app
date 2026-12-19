<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->json('weekend_days')->nullable()->after('slug');
            $table->string('default_duty_start', 5)->default('09:00')->after('weekend_days');
            $table->string('default_duty_end', 5)->default('18:00')->after('default_duty_start');
            $table->decimal('default_duty_hours', 4, 2)->default(9.00)->after('default_duty_end');
            $table->boolean('leave_defaults_seeded')->default(false)->after('default_duty_hours');
        });

        Schema::table('org_members', function (Blueprint $table) {
            $table->string('duty_start_time', 5)->nullable()->after('job_title');
            $table->string('duty_end_time', 5)->nullable()->after('duty_start_time');
            $table->decimal('duty_hours', 4, 2)->nullable()->after('duty_end_time');
        });

        Schema::create('leave_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('name');
            $table->string('code', 20);
            $table->unsignedSmallInteger('annual_days')->default(10);
            $table->boolean('is_paid')->default(true);
            $table->string('color', 20)->default('#2563EB');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['org_id', 'code']);
        });

        Schema::create('org_holidays', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('name');
            $table->date('date');
            $table->boolean('is_recurring')->default(false);
            $table->timestamps();

            $table->unique(['org_id', 'date']);
        });

        Schema::create('leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->foreignId('leave_type_id')->constrained('leave_types')->cascadeOnDelete();
            $table->date('start_date');
            $table->date('end_date');
            $table->decimal('days_count', 5, 1);
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('pending');
            $table->foreignId('reviewed_by_member_id')->nullable()->constrained('org_members')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('reviewer_note')->nullable();
            $table->timestamps();

            $table->index(['org_id', 'status']);
            $table->index(['org_id', 'start_date', 'end_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leave_requests');
        Schema::dropIfExists('org_holidays');
        Schema::dropIfExists('leave_types');

        Schema::table('org_members', function (Blueprint $table) {
            $table->dropColumn(['duty_start_time', 'duty_end_time', 'duty_hours']);
        });

        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn([
                'weekend_days',
                'default_duty_start',
                'default_duty_end',
                'default_duty_hours',
                'leave_defaults_seeded',
            ]);
        });
    }
};
