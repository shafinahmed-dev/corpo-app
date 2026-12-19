<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('field_checkins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->string('site_name', 160);
            $table->string('purpose', 255)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->unsignedInteger('accuracy_meters')->nullable();
            $table->string('location_label', 255)->nullable();
            $table->boolean('consent_given')->default(true);
            $table->string('photo_path')->nullable();
            $table->string('photo_name')->nullable();
            $table->timestamp('checked_in_at');
            $table->timestamps();

            $table->index(['org_id', 'checked_in_at']);
        });

        Schema::create('expense_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->string('title', 160);
            $table->date('claim_date');
            $table->json('items');
            $table->decimal('total_amount', 10, 2);
            $table->string('receipt_path')->nullable();
            $table->string('receipt_name')->nullable();
            $table->string('status', 20)->default('pending');
            $table->foreignId('reviewed_by_member_id')->nullable()->constrained('org_members')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('reviewer_note')->nullable();
            $table->timestamps();

            $table->index(['org_id', 'status']);
        });

        Schema::create('official_letter_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->string('letter_type', 40);
            $table->string('language', 5)->default('en');
            $table->string('purpose', 255)->nullable();
            $table->string('reference_code', 32)->unique();
            $table->string('status', 20)->default('pending');
            $table->foreignId('issued_by_member_id')->nullable()->constrained('org_members')->nullOnDelete();
            $table->timestamp('issued_at')->nullable();
            $table->text('custom_body')->nullable();
            $table->timestamps();

            $table->index(['org_id', 'status']);
        });

        Schema::create('help_desk_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('member_id')->nullable()->constrained('org_members')->nullOnDelete();
            $table->string('category', 30);
            $table->string('subject', 160);
            $table->text('description');
            $table->string('priority', 20)->default('normal');
            $table->boolean('is_anonymous')->default(false);
            $table->string('status', 20)->default('open');
            $table->foreignId('resolved_by_member_id')->nullable()->constrained('org_members')->nullOnDelete();
            $table->text('resolution_note')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['org_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('help_desk_tickets');
        Schema::dropIfExists('official_letter_requests');
        Schema::dropIfExists('expense_claims');
        Schema::dropIfExists('field_checkins');
    }
};
