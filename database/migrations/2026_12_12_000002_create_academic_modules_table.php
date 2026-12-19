<?php

use App\Data\AcademicModules;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic_modules', function (Blueprint $table) {
            $table->string('slug', 60)->primary();
            $table->string('title', 150);
            $table->string('subtitle', 255)->default('');
            $table->unsignedSmallInteger('position');
        });

        $value = DB::table('portfolio_settings')->where('key', 'catalog')->value('value');
        $existing = $value === null ? [] : json_decode($value, true, flags: JSON_THROW_ON_ERROR);
        $rows = [];
        foreach (AcademicModules::defaults() as $slug => $defaults) {
            $rows[] = [
                'slug' => $slug, 'title' => $existing[$slug]['title'] ?? $defaults['title'],
                'subtitle' => $existing[$slug]['subtitle'] ?? $defaults['subtitle'], 'position' => count($rows),
            ];
        }
        DB::table('academic_modules')->insert($rows);
    }

    public function down(): void
    {
        $catalog = DB::table('academic_modules')->orderBy('position')->get(['slug', 'title', 'subtitle'])
            ->mapWithKeys(fn ($row) => [$row->slug => ['title' => $row->title, 'subtitle' => $row->subtitle]])->all();
        DB::table('portfolio_settings')->updateOrInsert(['key' => 'catalog'], ['value' => json_encode($catalog, JSON_THROW_ON_ERROR)]);
        Schema::dropIfExists('academic_modules');
    }
};
