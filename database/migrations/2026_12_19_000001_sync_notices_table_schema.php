<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('notices')) {
            Schema::table('notices', function (Blueprint $table) {
                if (Schema::hasColumn('notices', 'content')) {
                    $table->text('content')->nullable()->change();
                }
                if (! Schema::hasColumn('notices', 'body')) {
                    $table->text('body')->nullable();
                }
                if (! Schema::hasColumn('notices', 'category')) {
                    $table->string('category', 40)->default('general');
                }
                if (! Schema::hasColumn('notices', 'priority')) {
                    $table->string('priority', 20)->default('normal');
                }
                if (! Schema::hasColumn('notices', 'requires_acknowledgment')) {
                    $table->boolean('requires_acknowledgment')->default(false);
                }
                if (! Schema::hasColumn('notices', 'attachment_path')) {
                    $table->string('attachment_path')->nullable();
                }
                if (! Schema::hasColumn('notices', 'attachment_name')) {
                    $table->string('attachment_name')->nullable();
                }
                if (! Schema::hasColumn('notices', 'published_at')) {
                    $table->timestamp('published_at')->nullable();
                }
            });
        }

        if (! Schema::hasTable('notice_acknowledgments')) {
            Schema::create('notice_acknowledgments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('notice_id')->constrained('notices')->cascadeOnDelete();
                $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
                $table->timestamp('acknowledged_at')->nullable();
                $table->timestamps();
                $table->unique(['notice_id', 'member_id']);
            });
        }
    }

    public function down(): void
    {
        // No-op or safe down
    }
};
