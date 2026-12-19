<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('author_member_id')->constrained('org_members')->cascadeOnDelete();
            $table->string('title');
            $table->text('content');
            $table->foreignId('target_branch_id')->nullable()->constrained('branches')->nullOnDelete();
            $table->foreignId('target_department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->boolean('is_pinned')->default(false);
            $table->timestamps();
        });

        Schema::create('notice_acknowledgments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('notice_id')->constrained('notices')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->timestamp('acknowledged_at');
            $table->timestamps();
            $table->unique(['notice_id', 'member_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notice_acknowledgments');
        Schema::dropIfExists('notices');
    }
};

