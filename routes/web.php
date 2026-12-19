<?php

use App\Http\Controllers\ReportsController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\WorkspaceChatController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GlobalSearchController;
use App\Http\Controllers\LeaveController;
use App\Http\Controllers\NoticeController;
use App\Http\Controllers\PeopleController;
use App\Http\Controllers\ServicesController;
use App\Http\Controllers\WorkspaceSettingsController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {
    Route::get('/workspace/search', GlobalSearchController::class)->name('workspace.search');

    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('/people', [PeopleController::class, 'index'])->name('people.index');
    Route::get('/people/{member}', [PeopleController::class, 'show'])
        ->whereNumber('member')
        ->name('people.show');
    Route::get('/people/{member}/preview', [PeopleController::class, 'preview'])
        ->whereNumber('member')
        ->name('people.preview');
    Route::post('/people', [PeopleController::class, 'storeMember'])->name('people.store');
    Route::patch('/people/{member}', [PeopleController::class, 'updateMember'])->name('people.update');
    Route::post('/org/branches', [PeopleController::class, 'storeBranch'])->name('org.branches.store');
    Route::post('/org/departments', [PeopleController::class, 'storeDepartment'])->name('org.departments.store');

    Route::get('/leave', [LeaveController::class, 'index'])->name('leave.index');
    Route::post('/leave/requests', [LeaveController::class, 'storeRequest'])->name('leave.requests.store');
    Route::get('/leave/requests/{leaveRequest}/attachment', [LeaveController::class, 'downloadAttachment'])->name('leave.requests.attachment');
    Route::patch('/leave/requests/{leaveRequest}/decision', [LeaveController::class, 'decide'])->name('leave.requests.decide');
    Route::patch('/leave/requests/{leaveRequest}/cancel', [LeaveController::class, 'cancel'])->name('leave.requests.cancel');

    Route::post('/leave/types', [LeaveController::class, 'storeLeaveType'])->name('leave.types.store');
    Route::patch('/leave/types/{leaveType}', [LeaveController::class, 'updateLeaveType'])->name('leave.types.update');
    Route::delete('/leave/types/{leaveType}', [LeaveController::class, 'destroyLeaveType'])->name('leave.types.destroy');

    Route::post('/leave/holidays', [LeaveController::class, 'storeHoliday'])->name('leave.holidays.store');
    Route::patch('/leave/holidays/{holiday}', [LeaveController::class, 'updateHoliday'])->name('leave.holidays.update');
    Route::delete('/leave/holidays/{holiday}', [LeaveController::class, 'destroyHoliday'])->name('leave.holidays.destroy');
    Route::post('/leave/holidays/preset-bd', [LeaveController::class, 'loadBangladeshHolidays'])->name('leave.holidays.preset');

    Route::patch('/leave/schedule', [LeaveController::class, 'updateOrgSchedule'])->name('leave.schedule.update');
    Route::patch('/leave/members/{member}/duty', [LeaveController::class, 'updateMemberDuty'])->name('leave.members.duty');

    Route::get('/services', [ServicesController::class, 'index'])->name('services.index');
    Route::post('/services/checkins', [ServicesController::class, 'storeCheckin'])->name('services.checkins.store');
    Route::get('/services/checkins/{checkin}/photo', [ServicesController::class, 'downloadCheckinPhoto'])->name('services.checkins.photo');

    Route::post('/services/expenses', [ServicesController::class, 'storeExpense'])->name('services.expenses.store');
    Route::patch('/services/expenses/{expense}/decision', [ServicesController::class, 'decideExpense'])->name('services.expenses.decide');
    Route::get('/services/expenses/{expense}/receipt', [ServicesController::class, 'downloadExpenseReceipt'])->name('services.expenses.receipt');

    Route::post('/services/letters', [ServicesController::class, 'storeLetter'])->name('services.letters.store');
    Route::patch('/services/letters/{letter}/decision', [ServicesController::class, 'decideLetter'])->name('services.letters.decide');

    Route::post('/services/tickets', [ServicesController::class, 'storeTicket'])->name('services.tickets.store');
    Route::patch('/services/tickets/{ticket}/status', [ServicesController::class, 'updateTicketStatus'])->name('services.tickets.status');

    Route::get('/notices', [NoticeController::class, 'index'])->name('notices.index');
    Route::post('/notices', [NoticeController::class, 'store'])->name('notices.store');
    Route::post('/notices/{notice}/acknowledge', [NoticeController::class, 'acknowledge'])->name('notices.acknowledge');
    Route::patch('/notices/{notice}/pin', [NoticeController::class, 'togglePin'])->name('notices.pin');
    Route::delete('/notices/{notice}', [NoticeController::class, 'destroy'])->name('notices.destroy');
    Route::get('/notices/{notice}/attachment', [NoticeController::class, 'downloadAttachment'])->name('notices.attachment');

    Route::get('/workspace/settings', [WorkspaceSettingsController::class, 'index'])->name('workspace.settings');
    Route::post('/workspace/settings', [WorkspaceSettingsController::class, 'update'])->name('workspace.settings.update');
    Route::delete('/workspace/settings/logo', [WorkspaceSettingsController::class, 'destroyLogo'])->name('workspace.settings.logo.destroy');
    Route::get('/workspace/logo', [WorkspaceSettingsController::class, 'logo'])->name('workspace.logo');

    Route::get('/workspace/chat/channels', [WorkspaceChatController::class, 'channels'])->name('workspace.chat.channels');
    Route::get('/workspace/chat/messages', [WorkspaceChatController::class, 'messages'])->name('workspace.chat.messages');
    Route::post('/workspace/chat/messages', [WorkspaceChatController::class, 'store'])->name('workspace.chat.store');
    Route::post('/workspace/chat/read', [WorkspaceChatController::class, 'markRead'])->name('workspace.chat.read');

    Route::get('/workspace/notifications', NotificationController::class)->name('workspace.notifications');

    Route::get('/reports', [ReportsController::class, 'index'])->name('reports.index');
    Route::get('/reports/export/{dataset}', [ReportsController::class, 'export'])->name('reports.export');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';