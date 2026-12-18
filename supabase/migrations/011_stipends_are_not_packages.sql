-- ============================================================================
-- Migration 011: monthly stipends are never counted as packages
--
-- The dashboard's Highest / Least / Average Package showed e.g. "110000 LPA"
-- because databases without the fixed get_company_statistics counted a
-- "1,10,000 per month" internship stipend as an annual package.
--
--   1. get_company_statistics: only annual amounts count. 'Stipend/mo' offers
--      and rupee amounts below one lakh ("45000", "11k") are monthly stipends
--      and are excluded. Reports packageRuleVersion = 2 so the app can tell
--      this version from older ones (and compute the figures itself if not).
--   2. Existing offers stored as INR below one lakh are re-labelled
--      'Stipend/mo', matching how the Excel import now stores them.
--
-- Safe to run more than once, before or after migration 008.
-- ============================================================================

-- 1. Package statistics
create or replace function public.get_company_statistics(p_batch_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with normalized_offers as (
    select
      po.company_id,
      c.name as company_name,
      po.student_id,
      case
        when po.package_amount is null then null
        -- One lakh rupees or more: an annual amount in rupees.
        when upper(trim(coalesce(po.package_unit, 'LPA'))) = 'INR' and po.package_amount >= 100000
          then round(po.package_amount / 100000.0, 2)
        -- Below one lakh rupees ("45000", "11k"): a monthly stipend, not a package.
        when upper(trim(coalesce(po.package_unit, 'LPA'))) = 'INR' and po.package_amount > 1000
          then null
        when upper(trim(coalesce(po.package_unit, 'LPA'))) in ('INR', 'LPA', '')
          then round(po.package_amount, 2)
        else null -- 'Stipend/mo': not an annual package
      end as lpa_amount
    from public.placement_offers po
    join public.companies c on c.id = po.company_id
    where po.batch_id = p_batch_id
  ),
  company_agg as (
    select
      company_id,
      company_name,
      count(*) as total_offers,
      count(distinct student_id) as unique_students,
      max(lpa_amount) as highest_package_lpa,
      case
        when count(lpa_amount) > 0 then round(avg(lpa_amount), 2)
        else null
      end as average_package_lpa
    from normalized_offers
    group by company_id, company_name
  ),
  student_offer_counts as (
    select student_id, count(*) as offer_count
    from normalized_offers
    group by student_id
  ),
  overview_agg as (
    select
      (select count(*) from normalized_offers) as total_offers,
      (select count(*) from student_offer_counts) as unique_students_placed,
      (select count(*) from company_agg) as companies_visited,
      (select max(lpa_amount) from normalized_offers) as highest_package_lpa,
      (select min(lpa_amount) from normalized_offers) as lowest_package_lpa,
      (
        select case when count(lpa_amount) > 0 then round(avg(lpa_amount), 2) else null end
        from normalized_offers
      ) as average_package_lpa,
      (select count(*) from student_offer_counts where offer_count >= 2) as multi_offer_students
  )
  select jsonb_build_object(
    'companies',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'companyId', ca.company_id,
            'companyName', ca.company_name,
            'totalOffers', ca.total_offers,
            'uniqueStudents', ca.unique_students,
            'highestPackageLpa', ca.highest_package_lpa,
            'averagePackageLpa', ca.average_package_lpa
          )
          order by ca.total_offers desc, ca.company_name asc
        )
        from company_agg ca
      ),
      '[]'::jsonb
    ),
    'overview',
    jsonb_build_object(
      'totalOffers', oa.total_offers,
      'uniqueStudentsPlaced', oa.unique_students_placed,
      'companiesVisited', oa.companies_visited,
      'highestPackageLpa', oa.highest_package_lpa,
      'lowestPackageLpa', oa.lowest_package_lpa,
      'averagePackageLpa', oa.average_package_lpa,
      'multiOfferStudents', oa.multi_offer_students,
      -- Lets the app detect an outdated function (see PACKAGE_RULE_VERSION).
      'packageRuleVersion', 2
    )
  )
  from overview_agg oa;
$$;

-- 2. Rupee amounts below one lakh are monthly stipends
update public.placement_offers
set package_unit = 'Stipend/mo'
where upper(trim(package_unit)) = 'INR'
  and package_amount > 1000
  and package_amount < 100000;
