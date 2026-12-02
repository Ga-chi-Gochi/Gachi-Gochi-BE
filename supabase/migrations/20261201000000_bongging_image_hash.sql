-- 봉그깅 사진 악용 막기
-- 1) 같은 파일(SHA-256)을 다른 사용자가 다시 쓰는 것도 찾을 수 있게 image_sha256 하나로 찾는 인덱스
-- 2) 생김새 지문(인지 해시) dHash·pHash 저장, 비슷한 사진이면 어떤 기록과 얼마나 가까운지 표시

alter table public.bongging_certifications
  add column dhashes bigint[],
  add column phashes bigint[],
  add column similar_to uuid references public.bongging_certifications (id) on delete set null,
  add column similar_dhash smallint,
  add column similar_phash smallint;

comment on column public.bongging_certifications.dhashes is '생김새 지문 dHash 64비트들: [전체, 띠 자른 범위, 가운데 90%] (받은 방향 그대로). 풀 수 없는 형식(HEIC 등)이면 null';
comment on column public.bongging_certifications.phashes is '생김새 지문 pHash 64비트들 (dhashes 와 같은 순서)';
comment on column public.bongging_certifications.similar_to is '비슷하다고 본 이전 인증 기록 (없으면 null)';

create index bongging_certifications_sha256 on public.bongging_certifications (image_sha256);

-- 새 사진의 비교용 지문들(보는 범위 × 8방향)과 저장된 지문들을 모두 짝지어 비교하고,
-- 한 쌍이라도 기준 안에 드는 기록 중 가장 가까운 것 하나를 돌려준다.
-- 지금은 전부 훑는다(MVP 규모). 기록이 수십만 건이 되면 지문을 16비트씩 4조각으로 나눈 인덱스로 바꾼다.
create function public.find_similar_bongging(
  p_dhash bigint[],
  p_phash bigint[],
  p_max_dhash integer,
  p_max_phash integer
)
returns table (id uuid, user_id uuid, dhash_distance integer, phash_distance integer)
language sql
stable
set search_path = ''
as $$
  select c.id, c.user_id, o.d, o.p
  from public.bongging_certifications c
  cross join lateral (
    select bit_count((s.d # q.d)::bit(64))::integer as d,
           bit_count((s.p # q.p)::bit(64))::integer as p
    from unnest(c.dhashes, c.phashes) as s(d, p)
    cross join unnest(p_dhash, p_phash) as q(d, p)
  ) o
  where c.dhashes is not null
    and o.d <= p_max_dhash
    and o.p <= p_max_phash
  order by o.d + o.p, c.received_at
  limit 1;
$$;

-- 서버(service_role)만 부를 수 있다
revoke execute on function public.find_similar_bongging(bigint[], bigint[], integer, integer) from public, anon, authenticated;
grant execute on function public.find_similar_bongging(bigint[], bigint[], integer, integer) to service_role;
