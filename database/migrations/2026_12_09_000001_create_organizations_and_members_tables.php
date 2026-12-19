<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organizations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->timestamps();
        });

        Schema::create('org_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('job_title')->default('Workspace Owner');
            $table->json('badges')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['org_id', 'user_id']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('active_org_id')
                ->nullable()
                ->constrained('organizations')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('active_org_id');
        });

        Schema::dropIfExists('org_members');
        Schema::dropIfExists('organizations');
    }
};
