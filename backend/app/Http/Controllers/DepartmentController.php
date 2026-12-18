<?php
namespace App\Http\Controllers;

use App\Models\Department;
use App\Services\AuditService;
use Illuminate\Http\Request;

/** FR-08: add, rename, hide (never delete). */
class DepartmentController extends Controller
{
    public function index(Request $r)
    {
        $q = Department::orderBy('name');
        if (!$r->boolean('all')) $q->where('is_visible', true);
        return $q->get();
    }
    public function store(Request $r, AuditService $audit)
    {
        $d = $r->validate(['name' => 'required|string|max:100']);
        $dep = Department::create($d); $audit->log('DEPARTMENT_CREATED', 'department:' . $dep->department_id);
        return response()->json($dep, 201);
    }
    public function update(Request $r, int $id, AuditService $audit)
    {
        $dep = Department::findOrFail($id);
        $dep->update($r->validate(['name' => 'sometimes|string|max:100', 'is_visible' => 'sometimes|boolean']));
        $audit->log('DEPARTMENT_UPDATED', 'department:' . $id);
        return $dep;
    }
}
