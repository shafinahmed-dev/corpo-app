<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $table) {
            $table->id();$table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('name');$table->string('city')->nullable();
            $table->string('address')->nullable();$table->timestamps();
        });

        Schema::create('departments', function (Blueprint $table) {
            $table->id();$table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('name');$table->timestamps();
        });

        Schema::table('org_members', function (Blueprint $table) {$table->foreignId('branch_id')->nullable()->after('user_id')->constrained('branches')->nullOnDelete();
            $table->foreignId('department_id')->nullable()->after('branch_id')->constrained('departments')->nullOnDelete();$table->foreignId('manager_id')->nullable()->after('department_id')->constrained('org_members')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('org_members', function (Blueprint $table) {$table->dropConstrainedForeignId('manager_id');
            $table->dropConstrainedForeignId('department_id');$table->dropConstrainedForeignId('branch_id');
        });

        Schema::dropIfExists('departments');
        Schema::dropIfExists('branches');
    }
};
