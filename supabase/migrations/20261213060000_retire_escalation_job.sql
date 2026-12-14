-- Retire the legacy schedule when it exists. Fresh installations never scheduled it.
select cron.unschedule(jobid)
from cron.job
where jobname = 'opero-escalations' and username = current_user;
