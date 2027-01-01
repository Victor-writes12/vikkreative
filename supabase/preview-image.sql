alter table public.projects add column if not exists preview_image text not null default '';
alter table public.projects add column if not exists thumb_clip_url text not null default '';
alter table public.projects add column if not exists show_video boolean not null default true;
alter table public.projects add column if not exists video_first boolean not null default false;

update public.projects
set thumb_clip_url = video_url, video_url = ''
where thumb_video and video_url <> '' and thumb_clip_url = '';
