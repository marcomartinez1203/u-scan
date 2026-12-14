-- Estación tecnológica. Revisión 1 del campus simulado.
INSERT INTO uscan.activities(station_id,code,version,spec_ref,stimulus_count)
SELECT s.id,a.code,1,'technological/v1/'||a.code,3 FROM uscan.stations s
 CROSS JOIN (VALUES ('navigation'),('request'),('submission'),('settings')) a(code)
 WHERE s.code='technological';

-- Solo códigos del catálogo publicado. El ensayo local comprueba la paridad con el frontend.
CREATE FUNCTION uscan.technological_map_v1(code text,item integer) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $$
 SELECT CASE code||'/'||item
 WHEN 'navigation/1' THEN '{
"home":{"actions":{"classes":"classes","library":"library","life":"life","directory":"directory"}},
"directory":{"actions":{"schedule":"directory_schedule","calendar":"directory_calendar","resources":"directory_resources","catalog":"directory_catalog","welfare":"directory_welfare","clubs":"directory_clubs","back":"home"}},
"classes":{"actions":{"schedule":"schedule","calendar":"calendar","back":"home","home":"home"}},
"review_schedule":{"actions":{"edit":"schedule"},"result":"schedule"},
"schedule":{"actions":{"choose":"review_schedule","back":"classes","home":"home"}},
"review_directory_schedule":{"actions":{"edit":"directory_schedule"},"result":"schedule"},
"directory_schedule":{"actions":{"choose":"review_directory_schedule","back":"directory","home":"home"}},
"review_calendar":{"actions":{"edit":"calendar"},"result":"calendar"},
"calendar":{"actions":{"choose":"review_calendar","back":"classes","home":"home"}},
"review_directory_calendar":{"actions":{"edit":"directory_calendar"},"result":"calendar"},
"directory_calendar":{"actions":{"choose":"review_directory_calendar","back":"directory","home":"home"}},
"library":{"actions":{"resources":"resources","catalog":"catalog","back":"home","home":"home"}},
"review_resources":{"actions":{"edit":"resources"},"result":"resources"},
"resources":{"actions":{"choose":"review_resources","back":"library","home":"home"}},
"review_directory_resources":{"actions":{"edit":"directory_resources"},"result":"resources"},
"directory_resources":{"actions":{"choose":"review_directory_resources","back":"directory","home":"home"}},
"review_catalog":{"actions":{"edit":"catalog"},"result":"catalog"},
"catalog":{"actions":{"choose":"review_catalog","back":"library","home":"home"}},
"review_directory_catalog":{"actions":{"edit":"directory_catalog"},"result":"catalog"},
"directory_catalog":{"actions":{"choose":"review_directory_catalog","back":"directory","home":"home"}},
"life":{"actions":{"welfare":"welfare","clubs":"clubs","back":"home","home":"home"}},
"review_welfare":{"actions":{"edit":"welfare"},"result":"welfare"},
"welfare":{"actions":{"choose":"review_welfare","back":"life","home":"home"}},
"review_directory_welfare":{"actions":{"edit":"directory_welfare"},"result":"welfare"},
"directory_welfare":{"actions":{"choose":"review_directory_welfare","back":"directory","home":"home"}},
"review_clubs":{"actions":{"edit":"clubs"},"result":"clubs"},
"clubs":{"actions":{"choose":"review_clubs","back":"life","home":"home"}},
"review_directory_clubs":{"actions":{"edit":"directory_clubs"},"result":"clubs"},
"directory_clubs":{"actions":{"choose":"review_directory_clubs","back":"directory","home":"home"}}
}'::jsonb
 WHEN 'navigation/2' THEN '{
"home":{"actions":{"classes":"classes","library":"library","life":"life","directory":"directory"}},
"directory":{"actions":{"schedule":"directory_schedule","calendar":"directory_calendar","resources":"directory_resources","catalog":"directory_catalog","welfare":"directory_welfare","clubs":"directory_clubs","back":"home"}},
"classes":{"actions":{"schedule":"schedule","calendar":"calendar","back":"home","home":"home"}},
"review_schedule":{"actions":{"edit":"schedule"},"result":"schedule"},
"schedule":{"actions":{"choose":"review_schedule","back":"classes","home":"home"}},
"review_directory_schedule":{"actions":{"edit":"directory_schedule"},"result":"schedule"},
"directory_schedule":{"actions":{"choose":"review_directory_schedule","back":"directory","home":"home"}},
"review_calendar":{"actions":{"edit":"calendar"},"result":"calendar"},
"calendar":{"actions":{"choose":"review_calendar","back":"classes","home":"home"}},
"review_directory_calendar":{"actions":{"edit":"directory_calendar"},"result":"calendar"},
"directory_calendar":{"actions":{"choose":"review_directory_calendar","back":"directory","home":"home"}},
"library":{"actions":{"resources":"resources","catalog":"catalog","back":"home","home":"home"}},
"review_resources":{"actions":{"edit":"resources"},"result":"resources"},
"resources":{"actions":{"choose":"review_resources","back":"library","home":"home"}},
"review_directory_resources":{"actions":{"edit":"directory_resources"},"result":"resources"},
"directory_resources":{"actions":{"choose":"review_directory_resources","back":"directory","home":"home"}},
"review_catalog":{"actions":{"edit":"catalog"},"result":"catalog"},
"catalog":{"actions":{"choose":"review_catalog","back":"library","home":"home"}},
"review_directory_catalog":{"actions":{"edit":"directory_catalog"},"result":"catalog"},
"directory_catalog":{"actions":{"choose":"review_directory_catalog","back":"directory","home":"home"}},
"life":{"actions":{"welfare":"welfare","clubs":"clubs","back":"home","home":"home"}},
"review_welfare":{"actions":{"edit":"welfare"},"result":"welfare"},
"welfare":{"actions":{"choose":"review_welfare","back":"life","home":"home"}},
"review_directory_welfare":{"actions":{"edit":"directory_welfare"},"result":"welfare"},
"directory_welfare":{"actions":{"choose":"review_directory_welfare","back":"directory","home":"home"}},
"review_clubs":{"actions":{"edit":"clubs"},"result":"clubs"},
"clubs":{"actions":{"choose":"review_clubs","back":"life","home":"home"}},
"review_directory_clubs":{"actions":{"edit":"directory_clubs"},"result":"clubs"},
"directory_clubs":{"actions":{"choose":"review_directory_clubs","back":"directory","home":"home"}}
}'::jsonb
 WHEN 'navigation/3' THEN '{
"home":{"actions":{"classes":"classes","library":"library","life":"life","directory":"directory"}},
"directory":{"actions":{"schedule":"directory_schedule","calendar":"directory_calendar","resources":"directory_resources","catalog":"directory_catalog","welfare":"directory_welfare","clubs":"directory_clubs","back":"home"}},
"classes":{"actions":{"schedule":"schedule","calendar":"calendar","back":"home","home":"home"}},
"review_schedule":{"actions":{"edit":"schedule"},"result":"schedule"},
"schedule":{"actions":{"choose":"review_schedule","back":"classes","home":"home"}},
"review_directory_schedule":{"actions":{"edit":"directory_schedule"},"result":"schedule"},
"directory_schedule":{"actions":{"choose":"review_directory_schedule","back":"directory","home":"home"}},
"review_calendar":{"actions":{"edit":"calendar"},"result":"calendar"},
"calendar":{"actions":{"choose":"review_calendar","back":"classes","home":"home"}},
"review_directory_calendar":{"actions":{"edit":"directory_calendar"},"result":"calendar"},
"directory_calendar":{"actions":{"choose":"review_directory_calendar","back":"directory","home":"home"}},
"library":{"actions":{"resources":"resources","catalog":"catalog","back":"home","home":"home"}},
"review_resources":{"actions":{"edit":"resources"},"result":"resources"},
"resources":{"actions":{"choose":"review_resources","back":"library","home":"home"}},
"review_directory_resources":{"actions":{"edit":"directory_resources"},"result":"resources"},
"directory_resources":{"actions":{"choose":"review_directory_resources","back":"directory","home":"home"}},
"review_catalog":{"actions":{"edit":"catalog"},"result":"catalog"},
"catalog":{"actions":{"choose":"review_catalog","back":"library","home":"home"}},
"review_directory_catalog":{"actions":{"edit":"directory_catalog"},"result":"catalog"},
"directory_catalog":{"actions":{"choose":"review_directory_catalog","back":"directory","home":"home"}},
"life":{"actions":{"welfare":"welfare","clubs":"clubs","back":"home","home":"home"}},
"review_welfare":{"actions":{"edit":"welfare"},"result":"welfare"},
"welfare":{"actions":{"choose":"review_welfare","back":"life","home":"home"}},
"review_directory_welfare":{"actions":{"edit":"directory_welfare"},"result":"welfare"},
"directory_welfare":{"actions":{"choose":"review_directory_welfare","back":"directory","home":"home"}},
"review_clubs":{"actions":{"edit":"clubs"},"result":"clubs"},
"clubs":{"actions":{"choose":"review_clubs","back":"life","home":"home"}},
"review_directory_clubs":{"actions":{"edit":"directory_clubs"},"result":"clubs"},
"directory_clubs":{"actions":{"choose":"review_directory_clubs","back":"directory","home":"home"}}
}'::jsonb
 WHEN 'request/1' THEN '{
"home":{"actions":{"match":"review_match","other":"review_other","invalid":"invalid"}},
"review_match":{"actions":{"edit":"home"},"result":"match"},
"review_other":{"actions":{"edit":"home"},"result":"other"},
"invalid":{"actions":{"match":"review_match","other":"review_other","invalid":"invalid"}}
}'::jsonb
 WHEN 'request/2' THEN '{
"home":{"actions":{"first_none":"home","first_maps":"maps_none","first_writing":"writing_none","first_photo":"photo_none","second_none":"home","second_am":"none_am","second_pm":"none_pm","invalid":"home"}},
"none_am":{"actions":{"first_none":"none_am","first_maps":"maps_am","first_writing":"writing_am","first_photo":"photo_am","second_none":"home","second_am":"none_am","second_pm":"none_pm","invalid":"none_am"}},
"none_pm":{"actions":{"first_none":"none_pm","first_maps":"maps_pm","first_writing":"writing_pm","first_photo":"photo_pm","second_none":"home","second_am":"none_am","second_pm":"none_pm","invalid":"none_pm"}},
"maps_none":{"actions":{"first_none":"home","first_maps":"maps_none","first_writing":"writing_none","first_photo":"photo_none","second_none":"maps_none","second_am":"maps_am","second_pm":"maps_pm","invalid":"maps_none"}},
"review_maps_am":{"actions":{"edit":"maps_am"},"result":"maps_am"},
"maps_am":{"actions":{"first_none":"none_am","first_maps":"maps_am","first_writing":"writing_am","first_photo":"photo_am","second_none":"maps_none","second_am":"maps_am","second_pm":"maps_pm","review":"review_maps_am"}},
"review_maps_pm":{"actions":{"edit":"maps_pm"},"result":"maps_pm"},
"maps_pm":{"actions":{"first_none":"none_pm","first_maps":"maps_pm","first_writing":"writing_pm","first_photo":"photo_pm","second_none":"maps_none","second_am":"maps_am","second_pm":"maps_pm","review":"review_maps_pm"}},
"writing_none":{"actions":{"first_none":"home","first_maps":"maps_none","first_writing":"writing_none","first_photo":"photo_none","second_none":"writing_none","second_am":"writing_am","second_pm":"writing_pm","invalid":"writing_none"}},
"review_writing_am":{"actions":{"edit":"writing_am"},"result":"writing_am"},
"writing_am":{"actions":{"first_none":"none_am","first_maps":"maps_am","first_writing":"writing_am","first_photo":"photo_am","second_none":"writing_none","second_am":"writing_am","second_pm":"writing_pm","review":"review_writing_am"}},
"review_writing_pm":{"actions":{"edit":"writing_pm"},"result":"writing_pm"},
"writing_pm":{"actions":{"first_none":"none_pm","first_maps":"maps_pm","first_writing":"writing_pm","first_photo":"photo_pm","second_none":"writing_none","second_am":"writing_am","second_pm":"writing_pm","review":"review_writing_pm"}},
"photo_none":{"actions":{"first_none":"home","first_maps":"maps_none","first_writing":"writing_none","first_photo":"photo_none","second_none":"photo_none","second_am":"photo_am","second_pm":"photo_pm","invalid":"photo_none"}},
"review_photo_am":{"actions":{"edit":"photo_am"},"result":"photo_am"},
"photo_am":{"actions":{"first_none":"none_am","first_maps":"maps_am","first_writing":"writing_am","first_photo":"photo_am","second_none":"photo_none","second_am":"photo_am","second_pm":"photo_pm","review":"review_photo_am"}},
"review_photo_pm":{"actions":{"edit":"photo_pm"},"result":"photo_pm"},
"photo_pm":{"actions":{"first_none":"none_pm","first_maps":"maps_pm","first_writing":"writing_pm","first_photo":"photo_pm","second_none":"photo_none","second_am":"photo_am","second_pm":"photo_pm","review":"review_photo_pm"}}
}'::jsonb
 WHEN 'request/3' THEN '{
"home":{"actions":{"match":"review_match","other":"review_other","invalid":"invalid"}},
"review_match":{"actions":{"edit":"home"},"result":"match"},
"review_other":{"actions":{"edit":"home"},"result":"other"},
"invalid":{"actions":{"match":"review_match","other":"review_other","invalid":"invalid"}}
}'::jsonb
 WHEN 'submission/1' THEN '{
"root_empty_empty":{"actions":{"classroom":"classroom_empty_empty","projects":"projects_empty_empty"}},
"classroom_empty_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty"}},
"review_classroom_guide_empty":{"actions":{"edit":"classroom_guide_empty"},"result":"guide"},
"classroom_guide_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","review":"review_classroom_guide_empty"}},
"review_classroom_map_empty":{"actions":{"edit":"classroom_map_empty"},"result":"map"},
"classroom_map_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","review":"review_classroom_map_empty"}},
"review_classroom_reading_empty":{"actions":{"edit":"classroom_reading_empty"},"result":"reading"},
"classroom_reading_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","review":"review_classroom_reading_empty"}},
"projects_empty_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty"}},
"review_projects_plan_empty":{"actions":{"edit":"projects_plan_empty"},"result":"plan"},
"projects_plan_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","review":"review_projects_plan_empty"}},
"review_projects_draft_empty":{"actions":{"edit":"projects_draft_empty"},"result":"draft"},
"projects_draft_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","review":"review_projects_draft_empty"}},
"review_projects_report_empty":{"actions":{"edit":"projects_report_empty"},"result":"report"},
"projects_report_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","review":"review_projects_report_empty"}},
"home":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty"}}
}'::jsonb
 WHEN 'submission/2' THEN '{
"root_empty_empty":{"actions":{"classroom":"classroom_empty_empty","projects":"projects_empty_empty"}},
"classroom_empty_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty"}},
"review_classroom_guide_empty":{"actions":{"edit":"classroom_guide_empty"},"result":"guide"},
"classroom_guide_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","review":"review_classroom_guide_empty"}},
"review_classroom_map_empty":{"actions":{"edit":"classroom_map_empty"},"result":"map"},
"classroom_map_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","review":"review_classroom_map_empty"}},
"review_classroom_reading_empty":{"actions":{"edit":"classroom_reading_empty"},"result":"reading"},
"classroom_reading_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","review":"review_classroom_reading_empty"}},
"projects_empty_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty"}},
"review_projects_plan_empty":{"actions":{"edit":"projects_plan_empty"},"result":"plan"},
"projects_plan_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","review":"review_projects_plan_empty"}},
"review_projects_draft_empty":{"actions":{"edit":"projects_draft_empty"},"result":"draft"},
"projects_draft_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","review":"review_projects_draft_empty"}},
"review_projects_report_empty":{"actions":{"edit":"projects_report_empty"},"result":"report"},
"projects_report_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","review":"review_projects_report_empty"}},
"home":{"actions":{"classroom":"classroom_empty_empty","projects":"projects_empty_empty"}}
}'::jsonb
 WHEN 'submission/3' THEN '{
"root_empty_empty":{"actions":{"classroom":"classroom_empty_empty","projects":"projects_empty_empty"}},
"classroom_empty_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty"}},
"classroom_guide_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","attach":"classroom_guide_guide"}},
"classroom_map_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","attach":"classroom_map_map"}},
"classroom_reading_empty":{"actions":{"back":"root_empty_empty","guide":"classroom_guide_empty","map":"classroom_map_empty","reading":"classroom_reading_empty","attach":"classroom_reading_reading"}},
"projects_empty_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty"}},
"projects_plan_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","attach":"projects_plan_plan"}},
"projects_draft_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","attach":"projects_draft_draft"}},
"projects_report_empty":{"actions":{"back":"root_empty_empty","plan":"projects_plan_empty","draft":"projects_draft_empty","report":"projects_report_empty","attach":"projects_report_report"}},
"root_empty_guide":{"actions":{"classroom":"classroom_empty_guide","projects":"projects_empty_guide"}},
"review_classroom_empty_guide":{"actions":{"edit":"classroom_empty_guide"},"result":"guide"},
"classroom_empty_guide":{"actions":{"back":"root_empty_guide","guide":"classroom_guide_guide","map":"classroom_map_guide","reading":"classroom_reading_guide","remove":"classroom_empty_empty","review":"review_classroom_empty_guide"}},
"review_classroom_guide_guide":{"actions":{"edit":"classroom_guide_guide"},"result":"guide"},
"classroom_guide_guide":{"actions":{"back":"root_empty_guide","guide":"classroom_guide_guide","map":"classroom_map_guide","reading":"classroom_reading_guide","attach":"classroom_guide_guide","remove":"classroom_guide_empty","review":"review_classroom_guide_guide"}},
"review_classroom_map_guide":{"actions":{"edit":"classroom_map_guide"},"result":"guide"},
"classroom_map_guide":{"actions":{"back":"root_empty_guide","guide":"classroom_guide_guide","map":"classroom_map_guide","reading":"classroom_reading_guide","attach":"classroom_map_map","remove":"classroom_map_empty","review":"review_classroom_map_guide"}},
"review_classroom_reading_guide":{"actions":{"edit":"classroom_reading_guide"},"result":"guide"},
"classroom_reading_guide":{"actions":{"back":"root_empty_guide","guide":"classroom_guide_guide","map":"classroom_map_guide","reading":"classroom_reading_guide","attach":"classroom_reading_reading","remove":"classroom_reading_empty","review":"review_classroom_reading_guide"}},
"review_projects_empty_guide":{"actions":{"edit":"projects_empty_guide"},"result":"guide"},
"projects_empty_guide":{"actions":{"back":"root_empty_guide","plan":"projects_plan_guide","draft":"projects_draft_guide","report":"projects_report_guide","remove":"projects_empty_empty","review":"review_projects_empty_guide"}},
"review_projects_plan_guide":{"actions":{"edit":"projects_plan_guide"},"result":"guide"},
"projects_plan_guide":{"actions":{"back":"root_empty_guide","plan":"projects_plan_guide","draft":"projects_draft_guide","report":"projects_report_guide","attach":"projects_plan_plan","remove":"projects_plan_empty","review":"review_projects_plan_guide"}},
"review_projects_draft_guide":{"actions":{"edit":"projects_draft_guide"},"result":"guide"},
"projects_draft_guide":{"actions":{"back":"root_empty_guide","plan":"projects_plan_guide","draft":"projects_draft_guide","report":"projects_report_guide","attach":"projects_draft_draft","remove":"projects_draft_empty","review":"review_projects_draft_guide"}},
"review_projects_report_guide":{"actions":{"edit":"projects_report_guide"},"result":"guide"},
"projects_report_guide":{"actions":{"back":"root_empty_guide","plan":"projects_plan_guide","draft":"projects_draft_guide","report":"projects_report_guide","attach":"projects_report_report","remove":"projects_report_empty","review":"review_projects_report_guide"}},
"root_empty_map":{"actions":{"classroom":"classroom_empty_map","projects":"projects_empty_map"}},
"review_classroom_empty_map":{"actions":{"edit":"classroom_empty_map"},"result":"map"},
"classroom_empty_map":{"actions":{"back":"root_empty_map","guide":"classroom_guide_map","map":"classroom_map_map","reading":"classroom_reading_map","remove":"classroom_empty_empty","review":"review_classroom_empty_map"}},
"review_classroom_guide_map":{"actions":{"edit":"classroom_guide_map"},"result":"map"},
"classroom_guide_map":{"actions":{"back":"root_empty_map","guide":"classroom_guide_map","map":"classroom_map_map","reading":"classroom_reading_map","attach":"classroom_guide_guide","remove":"classroom_guide_empty","review":"review_classroom_guide_map"}},
"review_classroom_map_map":{"actions":{"edit":"classroom_map_map"},"result":"map"},
"classroom_map_map":{"actions":{"back":"root_empty_map","guide":"classroom_guide_map","map":"classroom_map_map","reading":"classroom_reading_map","attach":"classroom_map_map","remove":"classroom_map_empty","review":"review_classroom_map_map"}},
"review_classroom_reading_map":{"actions":{"edit":"classroom_reading_map"},"result":"map"},
"classroom_reading_map":{"actions":{"back":"root_empty_map","guide":"classroom_guide_map","map":"classroom_map_map","reading":"classroom_reading_map","attach":"classroom_reading_reading","remove":"classroom_reading_empty","review":"review_classroom_reading_map"}},
"review_projects_empty_map":{"actions":{"edit":"projects_empty_map"},"result":"map"},
"projects_empty_map":{"actions":{"back":"root_empty_map","plan":"projects_plan_map","draft":"projects_draft_map","report":"projects_report_map","remove":"projects_empty_empty","review":"review_projects_empty_map"}},
"review_projects_plan_map":{"actions":{"edit":"projects_plan_map"},"result":"map"},
"projects_plan_map":{"actions":{"back":"root_empty_map","plan":"projects_plan_map","draft":"projects_draft_map","report":"projects_report_map","attach":"projects_plan_plan","remove":"projects_plan_empty","review":"review_projects_plan_map"}},
"review_projects_draft_map":{"actions":{"edit":"projects_draft_map"},"result":"map"},
"projects_draft_map":{"actions":{"back":"root_empty_map","plan":"projects_plan_map","draft":"projects_draft_map","report":"projects_report_map","attach":"projects_draft_draft","remove":"projects_draft_empty","review":"review_projects_draft_map"}},
"review_projects_report_map":{"actions":{"edit":"projects_report_map"},"result":"map"},
"projects_report_map":{"actions":{"back":"root_empty_map","plan":"projects_plan_map","draft":"projects_draft_map","report":"projects_report_map","attach":"projects_report_report","remove":"projects_report_empty","review":"review_projects_report_map"}},
"root_empty_reading":{"actions":{"classroom":"classroom_empty_reading","projects":"projects_empty_reading"}},
"review_classroom_empty_reading":{"actions":{"edit":"classroom_empty_reading"},"result":"reading"},
"classroom_empty_reading":{"actions":{"back":"root_empty_reading","guide":"classroom_guide_reading","map":"classroom_map_reading","reading":"classroom_reading_reading","remove":"classroom_empty_empty","review":"review_classroom_empty_reading"}},
"review_classroom_guide_reading":{"actions":{"edit":"classroom_guide_reading"},"result":"reading"},
"classroom_guide_reading":{"actions":{"back":"root_empty_reading","guide":"classroom_guide_reading","map":"classroom_map_reading","reading":"classroom_reading_reading","attach":"classroom_guide_guide","remove":"classroom_guide_empty","review":"review_classroom_guide_reading"}},
"review_classroom_map_reading":{"actions":{"edit":"classroom_map_reading"},"result":"reading"},
"classroom_map_reading":{"actions":{"back":"root_empty_reading","guide":"classroom_guide_reading","map":"classroom_map_reading","reading":"classroom_reading_reading","attach":"classroom_map_map","remove":"classroom_map_empty","review":"review_classroom_map_reading"}},
"review_classroom_reading_reading":{"actions":{"edit":"classroom_reading_reading"},"result":"reading"},
"classroom_reading_reading":{"actions":{"back":"root_empty_reading","guide":"classroom_guide_reading","map":"classroom_map_reading","reading":"classroom_reading_reading","attach":"classroom_reading_reading","remove":"classroom_reading_empty","review":"review_classroom_reading_reading"}},
"review_projects_empty_reading":{"actions":{"edit":"projects_empty_reading"},"result":"reading"},
"projects_empty_reading":{"actions":{"back":"root_empty_reading","plan":"projects_plan_reading","draft":"projects_draft_reading","report":"projects_report_reading","remove":"projects_empty_empty","review":"review_projects_empty_reading"}},
"review_projects_plan_reading":{"actions":{"edit":"projects_plan_reading"},"result":"reading"},
"projects_plan_reading":{"actions":{"back":"root_empty_reading","plan":"projects_plan_reading","draft":"projects_draft_reading","report":"projects_report_reading","attach":"projects_plan_plan","remove":"projects_plan_empty","review":"review_projects_plan_reading"}},
"review_projects_draft_reading":{"actions":{"edit":"projects_draft_reading"},"result":"reading"},
"projects_draft_reading":{"actions":{"back":"root_empty_reading","plan":"projects_plan_reading","draft":"projects_draft_reading","report":"projects_report_reading","attach":"projects_draft_draft","remove":"projects_draft_empty","review":"review_projects_draft_reading"}},
"review_projects_report_reading":{"actions":{"edit":"projects_report_reading"},"result":"reading"},
"projects_report_reading":{"actions":{"back":"root_empty_reading","plan":"projects_plan_reading","draft":"projects_draft_reading","report":"projects_report_reading","attach":"projects_report_report","remove":"projects_report_empty","review":"review_projects_report_reading"}},
"root_empty_plan":{"actions":{"classroom":"classroom_empty_plan","projects":"projects_empty_plan"}},
"review_classroom_empty_plan":{"actions":{"edit":"classroom_empty_plan"},"result":"plan"},
"classroom_empty_plan":{"actions":{"back":"root_empty_plan","guide":"classroom_guide_plan","map":"classroom_map_plan","reading":"classroom_reading_plan","remove":"classroom_empty_empty","review":"review_classroom_empty_plan"}},
"review_classroom_guide_plan":{"actions":{"edit":"classroom_guide_plan"},"result":"plan"},
"classroom_guide_plan":{"actions":{"back":"root_empty_plan","guide":"classroom_guide_plan","map":"classroom_map_plan","reading":"classroom_reading_plan","attach":"classroom_guide_guide","remove":"classroom_guide_empty","review":"review_classroom_guide_plan"}},
"review_classroom_map_plan":{"actions":{"edit":"classroom_map_plan"},"result":"plan"},
"classroom_map_plan":{"actions":{"back":"root_empty_plan","guide":"classroom_guide_plan","map":"classroom_map_plan","reading":"classroom_reading_plan","attach":"classroom_map_map","remove":"classroom_map_empty","review":"review_classroom_map_plan"}},
"review_classroom_reading_plan":{"actions":{"edit":"classroom_reading_plan"},"result":"plan"},
"classroom_reading_plan":{"actions":{"back":"root_empty_plan","guide":"classroom_guide_plan","map":"classroom_map_plan","reading":"classroom_reading_plan","attach":"classroom_reading_reading","remove":"classroom_reading_empty","review":"review_classroom_reading_plan"}},
"review_projects_empty_plan":{"actions":{"edit":"projects_empty_plan"},"result":"plan"},
"projects_empty_plan":{"actions":{"back":"root_empty_plan","plan":"projects_plan_plan","draft":"projects_draft_plan","report":"projects_report_plan","remove":"projects_empty_empty","review":"review_projects_empty_plan"}},
"review_projects_plan_plan":{"actions":{"edit":"projects_plan_plan"},"result":"plan"},
"projects_plan_plan":{"actions":{"back":"root_empty_plan","plan":"projects_plan_plan","draft":"projects_draft_plan","report":"projects_report_plan","attach":"projects_plan_plan","remove":"projects_plan_empty","review":"review_projects_plan_plan"}},
"review_projects_draft_plan":{"actions":{"edit":"projects_draft_plan"},"result":"plan"},
"projects_draft_plan":{"actions":{"back":"root_empty_plan","plan":"projects_plan_plan","draft":"projects_draft_plan","report":"projects_report_plan","attach":"projects_draft_draft","remove":"projects_draft_empty","review":"review_projects_draft_plan"}},
"review_projects_report_plan":{"actions":{"edit":"projects_report_plan"},"result":"plan"},
"projects_report_plan":{"actions":{"back":"root_empty_plan","plan":"projects_plan_plan","draft":"projects_draft_plan","report":"projects_report_plan","attach":"projects_report_report","remove":"projects_report_empty","review":"review_projects_report_plan"}},
"root_empty_draft":{"actions":{"classroom":"classroom_empty_draft","projects":"projects_empty_draft"}},
"review_classroom_empty_draft":{"actions":{"edit":"classroom_empty_draft"},"result":"draft"},
"classroom_empty_draft":{"actions":{"back":"root_empty_draft","guide":"classroom_guide_draft","map":"classroom_map_draft","reading":"classroom_reading_draft","remove":"classroom_empty_empty","review":"review_classroom_empty_draft"}},
"review_classroom_guide_draft":{"actions":{"edit":"classroom_guide_draft"},"result":"draft"},
"classroom_guide_draft":{"actions":{"back":"root_empty_draft","guide":"classroom_guide_draft","map":"classroom_map_draft","reading":"classroom_reading_draft","attach":"classroom_guide_guide","remove":"classroom_guide_empty","review":"review_classroom_guide_draft"}},
"review_classroom_map_draft":{"actions":{"edit":"classroom_map_draft"},"result":"draft"},
"classroom_map_draft":{"actions":{"back":"root_empty_draft","guide":"classroom_guide_draft","map":"classroom_map_draft","reading":"classroom_reading_draft","attach":"classroom_map_map","remove":"classroom_map_empty","review":"review_classroom_map_draft"}},
"review_classroom_reading_draft":{"actions":{"edit":"classroom_reading_draft"},"result":"draft"},
"classroom_reading_draft":{"actions":{"back":"root_empty_draft","guide":"classroom_guide_draft","map":"classroom_map_draft","reading":"classroom_reading_draft","attach":"classroom_reading_reading","remove":"classroom_reading_empty","review":"review_classroom_reading_draft"}},
"review_projects_empty_draft":{"actions":{"edit":"projects_empty_draft"},"result":"draft"},
"projects_empty_draft":{"actions":{"back":"root_empty_draft","plan":"projects_plan_draft","draft":"projects_draft_draft","report":"projects_report_draft","remove":"projects_empty_empty","review":"review_projects_empty_draft"}},
"review_projects_plan_draft":{"actions":{"edit":"projects_plan_draft"},"result":"draft"},
"projects_plan_draft":{"actions":{"back":"root_empty_draft","plan":"projects_plan_draft","draft":"projects_draft_draft","report":"projects_report_draft","attach":"projects_plan_plan","remove":"projects_plan_empty","review":"review_projects_plan_draft"}},
"review_projects_draft_draft":{"actions":{"edit":"projects_draft_draft"},"result":"draft"},
"projects_draft_draft":{"actions":{"back":"root_empty_draft","plan":"projects_plan_draft","draft":"projects_draft_draft","report":"projects_report_draft","attach":"projects_draft_draft","remove":"projects_draft_empty","review":"review_projects_draft_draft"}},
"review_projects_report_draft":{"actions":{"edit":"projects_report_draft"},"result":"draft"},
"projects_report_draft":{"actions":{"back":"root_empty_draft","plan":"projects_plan_draft","draft":"projects_draft_draft","report":"projects_report_draft","attach":"projects_report_report","remove":"projects_report_empty","review":"review_projects_report_draft"}},
"root_empty_report":{"actions":{"classroom":"classroom_empty_report","projects":"projects_empty_report"}},
"review_classroom_empty_report":{"actions":{"edit":"classroom_empty_report"},"result":"report"},
"classroom_empty_report":{"actions":{"back":"root_empty_report","guide":"classroom_guide_report","map":"classroom_map_report","reading":"classroom_reading_report","remove":"classroom_empty_empty","review":"review_classroom_empty_report"}},
"review_classroom_guide_report":{"actions":{"edit":"classroom_guide_report"},"result":"report"},
"classroom_guide_report":{"actions":{"back":"root_empty_report","guide":"classroom_guide_report","map":"classroom_map_report","reading":"classroom_reading_report","attach":"classroom_guide_guide","remove":"classroom_guide_empty","review":"review_classroom_guide_report"}},
"review_classroom_map_report":{"actions":{"edit":"classroom_map_report"},"result":"report"},
"classroom_map_report":{"actions":{"back":"root_empty_report","guide":"classroom_guide_report","map":"classroom_map_report","reading":"classroom_reading_report","attach":"classroom_map_map","remove":"classroom_map_empty","review":"review_classroom_map_report"}},
"review_classroom_reading_report":{"actions":{"edit":"classroom_reading_report"},"result":"report"},
"classroom_reading_report":{"actions":{"back":"root_empty_report","guide":"classroom_guide_report","map":"classroom_map_report","reading":"classroom_reading_report","attach":"classroom_reading_reading","remove":"classroom_reading_empty","review":"review_classroom_reading_report"}},
"review_projects_empty_report":{"actions":{"edit":"projects_empty_report"},"result":"report"},
"projects_empty_report":{"actions":{"back":"root_empty_report","plan":"projects_plan_report","draft":"projects_draft_report","report":"projects_report_report","remove":"projects_empty_empty","review":"review_projects_empty_report"}},
"review_projects_plan_report":{"actions":{"edit":"projects_plan_report"},"result":"report"},
"projects_plan_report":{"actions":{"back":"root_empty_report","plan":"projects_plan_report","draft":"projects_draft_report","report":"projects_report_report","attach":"projects_plan_plan","remove":"projects_plan_empty","review":"review_projects_plan_report"}},
"review_projects_draft_report":{"actions":{"edit":"projects_draft_report"},"result":"report"},
"projects_draft_report":{"actions":{"back":"root_empty_report","plan":"projects_plan_report","draft":"projects_draft_report","report":"projects_report_report","attach":"projects_draft_draft","remove":"projects_draft_empty","review":"review_projects_draft_report"}},
"review_projects_report_report":{"actions":{"edit":"projects_report_report"},"result":"report"},
"projects_report_report":{"actions":{"back":"root_empty_report","plan":"projects_plan_report","draft":"projects_draft_report","report":"projects_report_report","attach":"projects_report_report","remove":"projects_report_empty","review":"review_projects_report_report"}},
"home":{"actions":{"classroom":"classroom_empty_empty","projects":"projects_empty_empty"}}
}'::jsonb
 WHEN 'settings/1' THEN '{
"home":{"actions":{"space":"space","directory":"directory"}},
"directory":{"actions":{"agenda":"directory_agenda","notices":"directory_notices","back":"home"}},
"space":{"actions":{"preferences":"preferences","back":"home","home":"home"}},
"preferences":{"actions":{"agenda":"agenda","notices":"notices","back":"space","home":"home"}},
"review_agenda":{"actions":{"edit":"agenda"},"result":"agenda"},
"agenda":{"actions":{"choose":"review_agenda","back":"preferences","home":"home"}},
"review_directory_agenda":{"actions":{"edit":"directory_agenda"},"result":"agenda"},
"directory_agenda":{"actions":{"choose":"review_directory_agenda","back":"directory","home":"home"}},
"review_notices":{"actions":{"edit":"notices"},"result":"notices"},
"notices":{"actions":{"choose":"review_notices","back":"preferences","home":"home"}},
"review_directory_notices":{"actions":{"edit":"directory_notices"},"result":"notices"},
"directory_notices":{"actions":{"choose":"review_directory_notices","back":"directory","home":"home"}}
}'::jsonb
 WHEN 'settings/2' THEN '{
"review_day":{"actions":{"edit":"day"},"result":"day"},
"day":{"actions":{"day":"day","week":"home","month":"month","save":"review_day"}},
"review_home":{"actions":{"edit":"home"},"result":"week"},
"home":{"actions":{"day":"day","week":"home","month":"month","save":"review_home"}},
"review_month":{"actions":{"edit":"month"},"result":"month"},
"month":{"actions":{"day":"day","week":"home","month":"month","save":"review_month"}}
}'::jsonb
 WHEN 'settings/3' THEN '{
"review_home":{"actions":{"edit":"home"},"result":"all_all"},
"home":{"actions":{"first_all":"home","first_workshop":"workshop_all","first_talk":"talk_all","second_all":"home","second_am":"all_am","second_pm":"all_pm","clear":"home","review":"review_home"}},
"review_all_am":{"actions":{"edit":"all_am"},"result":"all_am"},
"all_am":{"actions":{"first_all":"all_am","first_workshop":"workshop_am","first_talk":"talk_am","second_all":"home","second_am":"all_am","second_pm":"all_pm","clear":"home","review":"review_all_am"}},
"review_all_pm":{"actions":{"edit":"all_pm"},"result":"all_pm"},
"all_pm":{"actions":{"first_all":"all_pm","first_workshop":"workshop_pm","first_talk":"talk_pm","second_all":"home","second_am":"all_am","second_pm":"all_pm","clear":"home","review":"review_all_pm"}},
"review_workshop_all":{"actions":{"edit":"workshop_all"},"result":"workshop_all"},
"workshop_all":{"actions":{"first_all":"home","first_workshop":"workshop_all","first_talk":"talk_all","second_all":"workshop_all","second_am":"workshop_am","second_pm":"workshop_pm","clear":"home","review":"review_workshop_all"}},
"review_workshop_am":{"actions":{"edit":"workshop_am"},"result":"workshop_am"},
"workshop_am":{"actions":{"first_all":"all_am","first_workshop":"workshop_am","first_talk":"talk_am","second_all":"workshop_all","second_am":"workshop_am","second_pm":"workshop_pm","clear":"home","review":"review_workshop_am"}},
"review_workshop_pm":{"actions":{"edit":"workshop_pm"},"result":"workshop_pm"},
"workshop_pm":{"actions":{"first_all":"all_pm","first_workshop":"workshop_pm","first_talk":"talk_pm","second_all":"workshop_all","second_am":"workshop_am","second_pm":"workshop_pm","clear":"home","review":"review_workshop_pm"}},
"review_talk_all":{"actions":{"edit":"talk_all"},"result":"talk_all"},
"talk_all":{"actions":{"first_all":"home","first_workshop":"workshop_all","first_talk":"talk_all","second_all":"talk_all","second_am":"talk_am","second_pm":"talk_pm","clear":"home","review":"review_talk_all"}},
"review_talk_am":{"actions":{"edit":"talk_am"},"result":"talk_am"},
"talk_am":{"actions":{"first_all":"all_am","first_workshop":"workshop_am","first_talk":"talk_am","second_all":"talk_all","second_am":"talk_am","second_pm":"talk_pm","clear":"home","review":"review_talk_am"}},
"review_talk_pm":{"actions":{"edit":"talk_pm"},"result":"talk_pm"},
"talk_pm":{"actions":{"first_all":"all_pm","first_workshop":"workshop_pm","first_talk":"talk_pm","second_all":"talk_all","second_am":"talk_am","second_pm":"talk_pm","clear":"home","review":"review_talk_pm"}}
}'::jsonb
 END
$$;
REVOKE ALL ON FUNCTION uscan.technological_map_v1(text,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION uscan.technological_map_v1(text,integer) TO uscan_workflow;

ALTER TABLE uscan.interaction_events
 DROP CONSTRAINT interaction_events_check,
 ADD CONSTRAINT interaction_events_check CHECK (CASE
    WHEN kind='tech_step' THEN stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail ~ '^[a-z_]+/[a-z_]+$'
    WHEN kind='tech_time' THEN stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail ~ '^[0-9]{1,10}$'
    WHEN kind IN ('present','restart','presentation_mode') THEN stimulus_no IS NOT NULL AND detail IS NOT NULL
      AND detail ~ '^(compact|medium|wide)[.](grid|linear)[.](base|large)[.](standard|contrast)$'
    WHEN kind='receipt' THEN stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail ~ '^[a-f0-9]{64}$'
    WHEN kind IN ('edits','exposure') THEN stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail ~ '^[0-9]{1,10}$'
    WHEN kind='comparison' THEN stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail IN ('yes','no')
    WHEN kind IN ('adaptation_on','adaptation_off') THEN
      stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail IN
        ('text_enlargement','contrast','description','assisted_reading','linear','alternative_input')
    WHEN kind='viewport' THEN detail IS NOT NULL AND detail IN ('compact','medium','wide')
    WHEN kind IN ('skip_item','listen','replay') THEN stimulus_no IS NOT NULL AND detail IS NULL
    WHEN kind IN ('help','pause','interrupt','resume') THEN detail IS NULL
    ELSE kind IN ('start','complete','skip') AND stimulus_no IS NULL AND detail IS NULL
  END);

CREATE OR REPLACE FUNCTION uscan.apply_interaction() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE ar activity_runs%ROWTYPE; target text; resolved integer; total smallint;
BEGIN
  SELECT * INTO STRICT ar FROM activity_runs WHERE id=NEW.activity_run_id FOR UPDATE;
  IF NEW.kind IN ('skip','complete') THEN
    SELECT stimulus_count INTO STRICT total FROM activities WHERE id=ar.activity_id;
    SELECT count(*) INTO resolved FROM (
      SELECT stimulus_no FROM responses WHERE run_id=ar.run_id AND activity_id=ar.activity_id
        AND answer_code IS NOT NULL
      UNION
      SELECT stimulus_no FROM interaction_events WHERE activity_run_id=ar.id AND kind='skip_item'
    ) items;
  END IF;
  CASE
    WHEN NEW.kind='start' AND ar.state='pending' THEN target:='active';
    WHEN NEW.kind='resume' AND ar.state IN ('paused','interrupted') THEN target:='active';
    WHEN NEW.kind='pause' AND ar.state='active' THEN target:='paused';
    WHEN NEW.kind='interrupt' AND ar.state='active' THEN target:='interrupted';
    WHEN NEW.kind='skip' AND ar.state IN ('pending','active','paused','interrupted')
      AND resolved<total THEN target:='skipped';
    WHEN NEW.kind='complete' AND ar.state='active' AND resolved=total THEN target:='completed';
    WHEN ar.state='active' AND NEW.kind='skip_item' THEN
      IF EXISTS (SELECT 1 FROM responses WHERE run_id=ar.run_id AND activity_id=ar.activity_id
        AND stimulus_no=NEW.stimulus_no AND answer_code IS NOT NULL) THEN
        RAISE EXCEPTION 'already_answered' USING ERRCODE='23514';
      END IF;
      RETURN NULL;
    WHEN ar.state='active' AND NEW.kind IN ('present','restart','presentation_mode','receipt','comparison','tech_step','tech_time')
      AND EXISTS (SELECT FROM activities WHERE id=ar.activity_id AND spec_ref='technological/v1/'||code)
      THEN RETURN NULL;
    WHEN ar.state='active' AND NEW.kind IN ('present','restart','presentation_mode','receipt','exposure','edits','comparison')
      AND EXISTS (SELECT FROM activities WHERE id=ar.activity_id AND spec_ref='cognitive/v1/'||code)
      THEN RETURN NULL;
    WHEN ar.state='active' AND NEW.kind IN ('listen','replay') AND EXISTS (
      SELECT FROM activities WHERE id=ar.activity_id AND spec_ref='auditory/v1/'||code
    ) THEN RETURN NULL;
    WHEN ar.state='active' AND NEW.kind IN ('help','adaptation_on','adaptation_off','viewport') THEN
      RETURN NULL;
    ELSE RAISE EXCEPTION 'invalid_activity_transition' USING ERRCODE='23514';
  END CASE;
  UPDATE activity_runs SET state=target,
    started_at=CASE WHEN NEW.kind='start' THEN NEW.recorded_at ELSE started_at END,
    ended_at=CASE WHEN target IN ('completed','skipped') THEN NEW.recorded_at END
    WHERE id=ar.id;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION uscan.check_code() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE spec text;
BEGIN
 IF TG_TABLE_NAME='responses' THEN
   SELECT spec_ref INTO STRICT spec FROM activities WHERE id=NEW.activity_id;
   IF NEW.answer_code IS NOT NULL AND NOT (
     (spec IN ('visual/v1/symbols','visual/v1/difference') AND NEW.answer_code IN ('option_1','option_2','option_3','option_4')) OR
     (spec IN ('visual/v1/reading','visual/v1/contrast') AND NEW.answer_code IN ('option_1','option_2','option_3')) OR
     (spec='auditory/v1/pairs' AND NEW.answer_code IN ('option_1','option_2')) OR
     (spec IN ('auditory/v1/everyday','auditory/v1/messages','auditory/v1/sequence') AND NEW.answer_code IN ('option_1','option_2','option_3')) OR
     (spec IN ('cognitive/v1/instructions','cognitive/v1/memory','cognitive/v1/target','cognitive/v1/steps')
       AND cognitive_shape_v1(split_part(spec,'/',3),NEW.stimulus_no,NEW.answer_code)) OR
     (spec LIKE 'technological/v1/%' AND EXISTS (
       SELECT FROM jsonb_each(technological_map_v1(split_part(spec,'/',3),NEW.stimulus_no)) entry
       WHERE entry.value->>'result'=NEW.answer_code)) OR
     approved_code(spec,NEW.answer_code)
   ) THEN RAISE EXCEPTION 'unapproved_answer' USING ERRCODE='23514'; END IF;
 ELSIF NOT approved_code((SELECT definition_ref FROM indicators WHERE id=NEW.indicator_id),NEW.outcome_code)
 THEN RAISE EXCEPTION 'unapproved_outcome' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;


CREATE FUNCTION uscan.technological_event_v1(execution uuid, item smallint, cmd jsonb) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE
 code text:=cmd->>'code'; action text:=cmd->>'kind'; operation uuid:=(cmd->>'key')::uuid;
 prior interaction_events%ROWTYPE; boundaries bigint; screen text; mapping jsonb; destination text; cursor_no bigint; goal text;
BEGIN
 SELECT * INTO prior FROM interaction_events WHERE activity_run_id=execution AND stimulus_no=item
  AND kind IN ('present','restart') ORDER BY event_no DESC LIMIT 1;
 IF NOT cmd ? 'attempt' OR (cmd->>'attempt')::uuid IS DISTINCT FROM prior.id THEN
   RAISE EXCEPTION 'stale_attempt' USING ERRCODE='23514';
 END IF;
 SELECT max(event_no) INTO boundaries FROM interaction_events
   WHERE activity_run_id=execution AND kind IN ('pause','interrupt','resume');
 IF action IN ('answer','step','mode') AND (prior.id IS NULL OR prior.event_no<=boundaries) THEN
   RAISE EXCEPTION 'presentation_required' USING ERRCODE='23514';
 END IF;
 -- Recibo de la operación para detectar reintentos con condiciones o datos distintos.
 INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
 VALUES(gen_random_uuid(),execution,'receipt',item,
        encode(sha256(convert_to(cmd::text,'UTF8')),'hex'));
 IF action='present' THEN
   INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
     VALUES(operation,execution,CASE WHEN prior.id IS NULL THEN 'present' ELSE 'restart' END,item,cmd->>'layout');
 ELSIF action IN ('step','answer') THEN
   SELECT e.event_no, CASE WHEN e.kind='tech_step' THEN split_part(e.detail,'/',2) ELSE 'home' END
     INTO STRICT cursor_no,screen FROM interaction_events e WHERE e.activity_run_id=execution
       AND e.kind IN ('present','restart','tech_step') ORDER BY event_no DESC LIMIT 1;
   IF cmd->'cursor' IS DISTINCT FROM to_jsonb(cursor_no) OR jsonb_typeof(cmd->'ms') IS DISTINCT FROM 'number'
     OR (cmd->>'ms') !~ '^[0-9]{1,10}$' OR (cmd->>'ms')::numeric>2147483647 THEN
      RAISE EXCEPTION 'stale_or_invalid_step' USING ERRCODE='23514'; END IF;
   mapping:=technological_map_v1(code,item)->screen;
   IF action='step' THEN
     destination:=mapping->'actions'->>(cmd->>'move');
     IF destination IS NULL THEN RAISE EXCEPTION 'invalid_transition' USING ERRCODE='23514'; END IF;
     INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
      VALUES(operation,execution,'tech_step',item,(cmd->>'move')||'/'||destination),
            (gen_random_uuid(),execution,'tech_time',item,cmd->>'ms');
   ELSE
     IF mapping->>'result' IS NULL OR mapping->>'result' IS DISTINCT FROM cmd->>'answer' THEN
        RAISE EXCEPTION 'review_required' USING ERRCODE='23514'; END IF;
     goal:=CASE code WHEN 'navigation' THEN (ARRAY['schedule','resources','welfare'])[item]
        WHEN 'request' THEN (ARRAY['match','maps_pm','match'])[item]
        WHEN 'submission' THEN (ARRAY['guide','plan','report'])[item]
        WHEN 'settings' THEN (ARRAY['agenda','day','workshop_pm'])[item] END;
     INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
       VALUES(gen_random_uuid(),execution,'comparison',item,CASE WHEN goal=cmd->>'answer' THEN 'yes' ELSE 'no' END);
   END IF;
 END IF;
 IF action<>'present' THEN
   INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
     VALUES(CASE WHEN action='mode' THEN operation ELSE gen_random_uuid() END,execution,'presentation_mode',item,cmd->>'layout');
 END IF;
 RETURN;
END $$;
REVOKE ALL ON FUNCTION uscan.technological_event_v1(uuid,smallint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION uscan.technological_event_v1(uuid,smallint,jsonb) TO uscan_workflow;

CREATE OR REPLACE FUNCTION uscan.station_plan_v1(p_station text, p_session uuid, p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE
 tech boolean:=p_station='technological'; model text; cognitive boolean:=p_station='cognitive';
 codes text[]; prefix text:=p_station||'/v1/';
 r station_runs%ROWTYPE; ar activity_runs%ROWTYPE; old_event interaction_events%ROWTYPE;
 old_answer responses%ROWTYPE; action text:=p_command->>'kind'; operation uuid;
 item smallint; resolved integer; next_no integer; adaptation text; snapshot jsonb;
BEGIN
 IF p_station='visual' THEN codes:=ARRAY['symbols','reading','contrast','difference'];
 ELSIF p_station='auditory' THEN codes:=ARRAY['everyday','pairs','messages','sequence'];
 ELSIF tech THEN codes:=ARRAY['navigation','request','submission','settings'];
 ELSIF cognitive THEN codes:=ARRAY['instructions','memory','target','steps'];
 ELSE RAISE EXCEPTION 'invalid_station' USING ERRCODE='23514'; END IF;
 PERFORM own_session(p_session);
 PERFORM lock_consent((SELECT consent_id FROM screenings WHERE id=p_session),'screening');
 SELECT sr.* INTO STRICT r FROM station_runs sr JOIN stations s ON s.id=sr.station_id
   JOIN screenings sc ON sc.id=sr.screening_id
   WHERE s.code=p_station AND sc.id=p_session AND sc.state='open';
 IF p_command IS NOT NULL THEN
   operation:=(p_command->>'key')::uuid;
   IF operation IS NULL OR action IS NULL OR jsonb_typeof(p_command)<>'object'
      OR (action='listen' AND p_station<>'auditory')
      OR (action IN ('present','mode') AND NOT (cognitive OR tech)) OR (action='step' AND NOT tech) OR (action='exposure' AND NOT cognitive)
      OR action NOT IN ('step','present','exposure','mode','listen','finish','start','resume','answer','pause','interrupt','help','skip','skip_item')
      OR p_command - (CASE
        WHEN action='finish' THEN ARRAY['key','kind']
        WHEN action IN ('start','resume') THEN ARRAY['key','kind','code','viewport']
        WHEN tech AND action='step' THEN ARRAY['key','kind','code','item','attempt','layout','cursor','move','ms']
        WHEN tech AND action='answer' THEN ARRAY['key','kind','code','item','attempt','layout','cursor','answer','ms','adaptations']
        WHEN tech THEN ARRAY['key','kind','code','item','attempt','layout']
        WHEN cognitive AND action='answer' THEN ARRAY['key','kind','code','item','attempt','layout','edits','answer','ms','adaptations']
        WHEN cognitive AND action='exposure' THEN ARRAY['key','kind','code','item','attempt','layout','ms']
        WHEN cognitive THEN ARRAY['key','kind','code','item','attempt','layout']
        WHEN action='answer' THEN ARRAY['key','kind','code','item','answer','ms','adaptations']
        ELSE ARRAY['key','kind','code','item'] END) <> '{}'::jsonb THEN
     RAISE EXCEPTION 'invalid_operation' USING ERRCODE='23514';
   END IF;
   IF action<>'finish' AND coalesce(p_command->>'code','') <>ALL(codes) THEN
     RAISE EXCEPTION 'invalid_activity' USING ERRCODE='23514';
   END IF;
   IF action IN ('start','resume') AND coalesce(p_command->>'viewport','') NOT IN ('compact','medium','wide') THEN
     RAISE EXCEPTION 'invalid_viewport' USING ERRCODE='23514';
   END IF;
   IF action NOT IN ('start','resume','finish') AND
      (jsonb_typeof(p_command->'item') IS DISTINCT FROM 'number' OR p_command->>'item' NOT IN ('1','2','3')) THEN
     RAISE EXCEPTION 'invalid_item' USING ERRCODE='23514';
   END IF;
   IF action='answer' THEN
     IF jsonb_typeof(p_command->'ms') IS DISTINCT FROM 'number' OR
       (p_command->>'ms') !~ '^[0-9]{1,10}$' OR (p_command->>'ms')::numeric > 2147483647 OR
       p_command->>'answer' IS NULL OR jsonb_typeof(p_command->'adaptations') IS DISTINCT FROM 'array' THEN
       RAISE EXCEPTION 'missing_answer' USING ERRCODE='23514';
     END IF;
     IF jsonb_array_length(p_command->'adaptations')>3 OR
       (SELECT count(DISTINCT v) FROM jsonb_array_elements_text(p_command->'adaptations') x(v)
         WHERE v IN ('text_enlargement','contrast','linear'))<>jsonb_array_length(p_command->'adaptations') THEN
       RAISE EXCEPTION 'invalid_adaptations' USING ERRCODE='23514';
     END IF;
   END IF;
   IF action='finish' THEN
     IF r.completed_at IS NULL THEN
       SELECT count(*) INTO resolved FROM activity_runs x JOIN activities a ON a.id=x.activity_id
         WHERE x.run_id=r.id AND x.state IN ('completed','skipped') AND a.version=1 AND a.code=ANY(codes)
           AND a.spec_ref=prefix||a.code AND a.stimulus_count=3;
       IF resolved<>4 THEN RAISE EXCEPTION 'unfinished' USING ERRCODE='23514'; END IF;
       UPDATE station_runs SET completed_at=clock_timestamp() WHERE id=r.id;
     END IF;
   ELSE
     IF r.completed_at IS NOT NULL THEN RAISE EXCEPTION 'closed' USING ERRCODE='23514'; END IF;
     IF action='start' THEN
       INSERT INTO activity_runs(run_id,activity_id)
       SELECT r.id,a.id FROM activities a WHERE a.station_id=r.station_id AND a.version=1
        AND a.spec_ref=prefix||a.code AND a.code=ANY(codes) AND a.stimulus_count=3
       ON CONFLICT(run_id,activity_id) DO NOTHING;
     END IF;
     SELECT x.* INTO STRICT ar FROM activity_runs x JOIN activities a ON a.id=x.activity_id
       WHERE x.run_id=r.id AND a.code=p_command->>'code' AND a.version=1 AND a.spec_ref=prefix||a.code;
     item:=(p_command->>'item')::smallint;
     SELECT * INTO old_event FROM interaction_events WHERE id=operation;
     SELECT * INTO old_answer FROM responses WHERE id=operation;
     IF old_event.id IS NOT NULL OR old_answer.id IS NOT NULL THEN
       IF (tech OR cognitive) AND action NOT IN ('start','resume') THEN
         IF NOT EXISTS (SELECT FROM interaction_events WHERE activity_run_id=ar.id AND kind='receipt'
            AND stimulus_no=item AND detail=encode(sha256(convert_to(p_command::text,'UTF8')),'hex'))
          THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
       ELSIF action='answer' THEN
         IF (old_answer.run_id,old_answer.activity_id,old_answer.stimulus_no,old_answer.answer_code,old_answer.duration_ms)
          IS DISTINCT FROM (r.id,ar.activity_id,item,p_command->>'answer',(p_command->>'ms')::integer)
          OR (SELECT array_agg(detail ORDER BY detail) FROM interaction_events
              WHERE activity_run_id=ar.id AND stimulus_no=item AND kind='adaptation_on' AND event_no<=old_answer.last_event_no)
             IS DISTINCT FROM (SELECT array_agg(v ORDER BY v) FROM jsonb_array_elements_text(p_command->'adaptations') x(v))
          THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
       ELSIF (old_event.activity_run_id,old_event.kind,old_event.stimulus_no)
         IS DISTINCT FROM (ar.id,CASE WHEN action='listen' AND old_event.kind='replay' THEN 'replay' ELSE action END,CASE WHEN action='skip' THEN NULL ELSE item END)
         OR (action IN ('start','resume') AND NOT EXISTS (
           SELECT 1 FROM interaction_events WHERE activity_run_id=ar.id AND event_no=old_event.event_no+1
             AND kind='viewport' AND detail=p_command->>'viewport'))
         OR (action='skip' AND item<>1+
           (SELECT count(*) FROM responses WHERE run_id=r.id AND activity_id=ar.activity_id)+
           (SELECT count(*) FROM interaction_events WHERE activity_run_id=ar.id AND kind='skip_item'))
         THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
     ELSIF action IN ('start','resume') THEN
       IF item IS NOT NULL THEN RAISE EXCEPTION 'unexpected_item' USING ERRCODE='23514'; END IF;
       INSERT INTO interaction_events(id,activity_run_id,kind) VALUES(operation,ar.id,action);
       INSERT INTO interaction_events(id,activity_run_id,kind,detail)
         VALUES(gen_random_uuid(),ar.id,'viewport',p_command->>'viewport');
     ELSE
       SELECT count(*) INTO resolved FROM (
         SELECT stimulus_no FROM responses WHERE run_id=r.id AND activity_id=ar.activity_id AND answer_code IS NOT NULL
         UNION SELECT stimulus_no FROM interaction_events WHERE activity_run_id=ar.id AND kind='skip_item'
       ) seen;
       IF item IS DISTINCT FROM resolved+1 OR ar.state<>'active' THEN
         RAISE EXCEPTION 'stale_item' USING ERRCODE='23514';
       END IF;
       IF tech THEN
         PERFORM technological_event_v1(ar.id,item,p_command);
       ELSIF cognitive THEN
         model:=cognitive_event_v1(ar.id,item,p_command);
       END IF;
       IF action IN ('step','present','exposure','mode') THEN NULL;
       ELSIF action='listen' THEN
         INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no)
          VALUES(operation,ar.id,CASE WHEN EXISTS (
           SELECT FROM interaction_events WHERE activity_run_id=ar.id AND stimulus_no=item AND kind='listen'
          ) THEN 'replay' ELSE 'listen' END,item);
       ELSIF action='answer' THEN
         IF p_station='auditory' AND NOT EXISTS (
           SELECT FROM interaction_events WHERE activity_run_id=ar.id AND stimulus_no=item AND kind='listen'
         ) THEN RAISE EXCEPTION 'listen_first' USING ERRCODE='23514'; END IF;
         FOR adaptation IN SELECT DISTINCT jsonb_array_elements_text(p_command->'adaptations') LOOP
           INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
             VALUES(gen_random_uuid(),ar.id,'adaptation_on',item,adaptation);
         END LOOP;
         SELECT coalesce(max(sequence_no),0)+1 INTO next_no FROM responses WHERE run_id=r.id;
         INSERT INTO responses(id,run_id,activity_id,sequence_no,answer_code,duration_ms,stimulus_no)
           VALUES(operation,r.id,ar.activity_id,next_no,p_command->>'answer',(p_command->>'ms')::integer,item);
       ELSIF action IN ('pause','interrupt','help','skip','skip_item') THEN
         INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no)
           VALUES(operation,ar.id,action,CASE WHEN action='skip' THEN NULL ELSE item END);
       ELSE RAISE EXCEPTION 'invalid_action' USING ERRCODE='23514'; END IF;
       IF item=3 AND action IN ('answer','skip_item') THEN
         INSERT INTO interaction_events(id,activity_run_id,kind) VALUES(gen_random_uuid(),ar.id,'complete');
       END IF;
     END IF;
   END IF;
 END IF;

 SELECT jsonb_agg(jsonb_build_object(
   'code',a.code,'total',a.stimulus_count,'state',coalesce(x.state,'pending'),
   'answered',ans.n,'done',CASE WHEN x.state='skipped' THEN a.stimulus_count ELSE ans.n+
     (SELECT count(*) FROM interaction_events e WHERE e.activity_run_id=x.id AND e.kind='skip_item') END,
   'closed',sr.completed_at IS NOT NULL) ||
   CASE WHEN tech THEN jsonb_build_object('cursor',coalesce((SELECT max(event_no) FROM interaction_events WHERE activity_run_id=x.id AND kind IN ('present','restart','tech_step')),0)) ELSE '{}'::jsonb END ||
   CASE WHEN (cognitive OR tech) THEN jsonb_build_object('attempt',(
      SELECT e.id FROM interaction_events e WHERE e.activity_run_id=x.id AND e.kind IN ('present','restart')
        AND x.state NOT IN ('skipped','completed') AND e.stimulus_no=1+ans.n+
        (SELECT count(*) FROM interaction_events o WHERE o.activity_run_id=x.id AND o.kind='skip_item')
      ORDER BY e.event_no DESC LIMIT 1
    )) || CASE WHEN a.code='memory' AND model IS NOT NULL THEN jsonb_build_object('model',model)
              ELSE '{}'::jsonb END
   ELSE '{}'::jsonb END ORDER BY a.code) INTO snapshot
 FROM activities a JOIN station_runs sr ON sr.id=r.id AND sr.station_id=a.station_id
 LEFT JOIN activity_runs x ON x.run_id=sr.id AND x.activity_id=a.id
 CROSS JOIN LATERAL (SELECT count(DISTINCT stimulus_no) n FROM responses
   WHERE run_id=sr.id AND activity_id=a.id AND answer_code IS NOT NULL) ans
 WHERE a.code=ANY(codes) AND a.version=1 AND a.spec_ref=prefix||a.code AND a.stimulus_count=3;
 IF jsonb_array_length(snapshot) IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'invalid_plan' USING ERRCODE='23514'; END IF;
 RETURN snapshot;
END $$;

CREATE FUNCTION public.uscan_technological_v1(p_session uuid,p_command jsonb) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
 SELECT uscan.station_plan_v1('technological',p_session,p_command)
$$;
GRANT CREATE ON SCHEMA public TO uscan_workflow;
ALTER FUNCTION public.uscan_technological_v1(uuid,jsonb) OWNER TO uscan_workflow;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
REVOKE ALL ON FUNCTION public.uscan_technological_v1(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.uscan_technological_v1(uuid,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
