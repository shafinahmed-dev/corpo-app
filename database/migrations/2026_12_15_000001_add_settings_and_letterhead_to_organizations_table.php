<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->string('tagline', 160)->nullable()->after('slug');
            $table->string('logo_path')->nullable()->after('tagline');
            $table->string('address', 300)->nullable()->after('logo_path');
            $table->string('phone', 60)->nullable()->after('address');
            $table->string('email', 160)->nullable()->after('phone');
            $table->string('website', 160)->nullable()->after('email');
            $table->string('registration_number', 100)->nullable()->after('website');
            $table->string('signatory_name', 120)->nullable()->after('registration_number');
            $table->string('signatory_title', 120)->nullable()->after('signatory_name');
        });
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn([
                'tagline',
                'logo_path',
                'address',
                'phone',
                'email',
                'website',
                'registration_number',
                'signatory_name',
                'signatory_title',
            ]);
        });
    }
};
