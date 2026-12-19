import { Link } from 'react-router-dom';
import { ArrowLeft, Heart, Sparkles } from 'lucide-react';
import { useDoiRecords } from '@/hooks/useDoiRecords';
import DoiAddDialog from '@/components/DoiAddDialog';
import DoiStats from '@/components/DoiStats';
import DoiLocationMap from '@/components/DoiLocationMap';
import DoiCharts from '@/components/DoiCharts';
import DoiSummaryTabs from '@/components/DoiSummaryTabs';
import DoiHistory from '@/components/DoiHistory';

const DoiTracker = () => {
  const { records, loading, addRecord, deleteRecord, saveReview, updateRecord } = useDoiRecords();

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 top-80 h-80 w-80 rounded-full bg-secondary/10 blur-3xl" />

      <div className="relative container mx-auto max-w-5xl px-4 py-6 sm:py-8">
        <Link
          to="/"
          className="group mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          返回首页
        </Link>

        <header className="animate-fade-in relative mb-6 overflow-hidden rounded-[2rem] border border-border/60 bg-gradient-to-br from-primary/10 via-card to-secondary/10 p-6 shadow-sm sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-44 w-44 rounded-full bg-secondary/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-lg shadow-primary/25">
                <Heart className="h-7 w-7 fill-current" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">DOI 记录</h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary/70" />
                  记录每次甜蜜时刻，留住每一份心动
                </p>
              </div>
            </div>
            <DoiAddDialog onAdd={addRecord} />
          </div>
        </header>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[2rem] border border-border/60 bg-card py-16 text-muted-foreground shadow-sm">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
            <p className="text-sm">加载中…</p>
          </div>
        ) : (
          <div className="space-y-6">
            <DoiStats records={records} />
            <DoiLocationMap records={records} />
            <DoiCharts records={records} />
            <DoiSummaryTabs records={records} />
            <DoiHistory
              records={records}
              onDelete={deleteRecord}
              onSaveReview={saveReview}
              onEdit={updateRecord}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default DoiTracker;
