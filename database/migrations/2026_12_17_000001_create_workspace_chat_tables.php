<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chat_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('channel_key', 64);
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->text('body');
            $table->timestamps();

            $table->index(['org_id', 'channel_key', 'id']);
        });

        Schema::create('chat_reads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('org_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('org_members')->cascadeOnDelete();
            $table->string('channel_key', 64);
            $table->unsignedBigInteger('last_read_message_id')->default(0);
            $table->timestamps();

            $table->unique(['member_id', 'channel_key']);
            $table->index(['org_id', 'member_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chat_reads');
        Schema::dropIfExists('chat_messages');
    }
};
