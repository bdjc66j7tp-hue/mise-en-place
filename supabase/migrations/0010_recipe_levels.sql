-- Give every public recipe a kitchen level (only where none is set yet).

update public.recipes set difficulty = 'Beginner'
where difficulty is null and id in (
  '9b3ad0bf-211f-4302-93b8-2ad7411e06b0',
  'f7e655e5-2997-4626-8861-306502dcc159',
  'e27264ae-5ce1-464c-883b-6c2352bed030',
  'f73244c9-6674-417a-8e21-983c300ed270',
  '483e33fc-d458-4a98-9043-87a752efdd88',
  'de4760bc-0696-4e35-82bf-4dbc8fe26dae',
  '4cb9994f-90d5-4703-83ca-d18cf694632c',
  '691d1452-1bbd-4580-9f95-13bb9ab98d82',
  '1b2e2600-0e52-4e37-a532-762f4a356130',
  '6ab44859-3fa6-4491-9a04-5fae157a4a20',
  'a7680d94-4e3e-4e08-8276-81e826b6b62c',
  'd76c8a01-1a82-4094-a182-520b577ab4a4',
  '55d59c29-f8c4-44ea-8972-b001db5ffe75',
  '121c63aa-8259-4829-a462-4119f5151295',
  'a58e3315-b352-4d6f-ad79-bc281d626a57',
  '567adec4-eb5c-47a4-9f13-b5c7fc87a7bb',
  'ec0acfa8-ab43-43d0-b308-e6054f12f7b9',
  'b8a4f5e3-31ea-4170-91d5-692c23b19593',
  'a4ec30bc-1791-4611-a01f-c5b8be4c6453',
  'f378f8e0-7671-48a5-9f4d-828bcdb17819',
  '68133e62-e2a4-4202-8d41-4dddea47da32',
  '376d40cb-9c85-4ba3-bf40-317ee32cc2da',
  'f8be55c3-8c87-469c-8ea7-f9ea51201ffe',
  'b559d41c-6a26-4332-a65a-f66c05502cce',
  '51c51949-1df4-4b9e-a99c-51c29dfff7de'
);

update public.recipes set difficulty = 'Novice'
where difficulty is null and id in (
  '69bc6711-a86b-4836-8a69-23e8dc82442a',
  'fcea596e-7da5-4887-b58e-20a7c40f711e',
  '7851e989-c55c-4d95-ba56-0f2e3ec0fdb4',
  '9f169060-524e-451b-bb09-59ec54953c06',
  '958e0453-be96-4ff6-865c-34404cce91ef',
  '44c0c92c-0602-4947-8aa4-0947f14f7767',
  'f8bd152c-35e2-4d73-99c6-1cd8c6cf8bb0',
  '98c61ef2-a7bf-4d71-a895-30360d4c21be',
  '47243d95-0f2a-46d4-a9bc-2b6c8e2543cc',
  '955afdc6-477d-4a12-9c55-cd7f5a1f1282',
  'b276ad04-97e6-49a8-823d-cb3a2ce5e851',
  'e524cfb3-eda2-4fba-b1f4-0742e2947074',
  'd2e0ad29-f145-43c9-8a1e-bdea24f93181',
  '976635b4-5e1c-4d66-bc3d-8463e0f634de',
  'df6a4a34-2c19-45bb-9908-6e6cbe11f91e',
  'feeef5f0-e684-48fe-bfbf-ddf252c32c85',
  '8ea1c79e-3d5f-4b50-b4a4-785fc4f3c063',
  '73802306-d6b6-45e0-8028-e2133dd6aafb',
  'c6c44667-f2da-47a3-8822-2a487c7ff6ee',
  '17775e4b-7769-4e86-b645-14d9c3c98217',
  '9e467c8f-ff8e-44ee-a8e4-7d9602fd6d3f',
  '9d015cad-3a86-4093-8cf8-7d8a32a40dba',
  'e87110e2-9130-49d4-a42c-0db2d67dc5a2',
  '69937d6c-13c9-462f-8a3a-a7cb4073e5c4',
  'fe282c7b-a89c-425e-9bcf-81583872a800',
  '05c02813-af09-45d1-9700-7036d0845ad7',
  '7692e4d6-a1d1-4c17-9e05-b0929984d530',
  'e07ce68b-9cd3-4457-8ab0-0cbc2a04553d',
  'f4c56b20-4ae5-45af-8595-ddd8a703e5c4',
  'eb23b372-5751-4b7a-bb33-3aed4aaefc29',
  '31b1075f-550e-4dd7-870a-d82547eaebe6',
  '91d6f498-0a78-457e-9b4c-5fd8120400f9',
  '4cc7a6e5-f655-4d53-8666-3c27dc8e7d3e',
  '6d6a5429-d34f-4f9a-9a25-06253034ff31',
  '2df31fb4-98bd-48fb-a64f-ae3d9fe2d87c',
  '9de5b48d-5b60-43dd-8dd5-44d17aec4c09',
  '99153f0b-c05b-4374-a9e9-844ad8f6da1b',
  '8f9361fb-d313-4b6c-94d1-4ec667eb65ae'
);

update public.recipes set difficulty = 'Line Cook'
where difficulty is null and id in (
  '422db712-7744-4ad8-a4a7-94bf65842c37',
  'b29f06ee-2573-41fd-992f-0f5d23b4ed2b',
  'b8b8b066-8073-45cc-900b-7c1fb445b250',
  '5ab91881-3b97-4497-b488-8ff22683b0b6',
  'c77b9377-781f-4900-82f6-14a8dbc3dacc',
  '09b4488e-acf2-442c-866f-ac0d2ad98f65',
  '85cf9281-34cf-4502-9ad2-5aefb773bd0d',
  '8dd089f1-47fe-4315-8128-93198d03e015',
  'c3572551-149a-4e73-8f39-b90910b3d229',
  '191b52a3-d637-45fc-9314-bf6a05fb0a67',
  '9a29fc15-be62-43f7-8c8a-2cc8500f6182',
  '84e7b3f7-9b7b-4ec8-83ca-4c3de1aed45e',
  '0eba013d-7d2a-4a2c-a425-e6eb415acab5'
);

update public.recipes set difficulty = 'Chef'
where difficulty is null and id in (
  '29ee33f6-460b-4fe5-96be-8bc735973042'
);
