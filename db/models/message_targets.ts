// deno-lint-ignore-file require-await
import { assert } from 'std/assert/assert.ts'
import { JsonValue, MessageTargetType } from '../../db.d.ts'
import {
  Maybe,
  MessageTargetEntities,
  RenderedEmployee,
  RenderedMessageTarget,
  RenderedMessageTargets,
  RenderedOrganization,
  TrxOrDbOrQueryCreator,
} from '../../types.ts'
import { organizations } from './organizations.ts'
import { employees } from './employees.ts'
import isString from '../../util/isString.ts'
import { employeeDisplay } from '../../util/healthWorkerDisplay.ts'
import { BY_TARGET_UUID, MessageTargetCategory } from '../../shared/message_targets.ts'
import { promiseProps } from '../../util/promiseProps.ts'
import { SERVER_COUNTRY } from './countries.ts'
import { addresses } from './addresses.ts'
import { pluralize } from '../../util/pluralize.ts'
import { pMap } from '../../util/inParallel.ts'
import entries from '../../util/entries.ts'

type Display = {
  display: string
  description: string
  avatar_url?: Maybe<string>
}

type IntermediateTargetResult<TargetType extends MessageTargetType> = {
  target_type: TargetType
  target_uuid?: string | null
  target_value?: JsonValue
}

// What a selected target is submitted as: the uuid of an employee or organization, or the value of a region, role or category
function targetId(target: IntermediateTargetResult<MessageTargetType>): string {
  const id = target.target_uuid ?? target.target_value
  assert(isString(id))
  return id
}

const TARGET_ENTITY_FETCHERS = {
  async employee(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'employee'>,
  ): Promise<RenderedEmployee> {
    assert(target.target_type === 'employee')
    assert(target.target_uuid)
    assert(!target.target_value)
    return employees.getById(trx, target.target_uuid)
  },
  async organization(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'organization'>,
  ): Promise<RenderedOrganization> {
    assert(target.target_type === 'organization')
    assert(target.target_uuid)
    assert(!target.target_value)
    return organizations.getById(trx, target.target_uuid)
  },
  async role(
    _trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'role'>,
  ): Promise<string> {
    assert(target.target_type === 'role')
    assert(!target.target_uuid)
    assert(isString(target.target_value))
    return target.target_value
  },
  async organization_category(
    _trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'organization_category'>,
  ): Promise<string> {
    assert(target.target_type === 'organization_category')
    assert(!target.target_uuid)
    assert(target.target_value)
    assert(isString(target.target_value))
    return target.target_value
  },
  async locality(
    _trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'locality'>,
  ): Promise<string> {
    assert(target.target_type === 'locality')
    assert(!target.target_uuid)
    assert(target.target_value)
    assert(isString(target.target_value))
    return target.target_value
  },
  async administrative_area_level_1(
    _trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'administrative_area_level_1'>,
  ): Promise<string> {
    assert(target.target_type === 'administrative_area_level_1')
    assert(!target.target_uuid)
    assert(target.target_value)
    assert(isString(target.target_value))
    return target.target_value
  },
  async administrative_area_level_2(
    _trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'administrative_area_level_2'>,
  ): Promise<string> {
    assert(target.target_type === 'administrative_area_level_2')
    assert(!target.target_uuid)
    assert(target.target_value)
    assert(isString(target.target_value))
    return target.target_value
  },
} satisfies {
  [T in MessageTargetType]: ((
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<T>,
  ) => Promise<MessageTargetEntities[T]>)
}

const TARGET_DISPLAYS = {
  employee(entity: RenderedEmployee): Display {
    return employeeDisplay(entity)
  },
  organization(entity: RenderedOrganization): Display {
    return {
      display: entity.name,
      description: entity.formatted_address!,
    }
  },
  role(entity: string): Display {
    return {
      display: `All ${pluralize(entity, 2)}`,
      description: 'Profession',
    }
  },
  organization_category(entity: string): Display {
    return {
      display: `All ${pluralize(entity, 2)}`,
      description: 'Facility Category',
    }
  },
  locality(entity: string): Display {
    return {
      display: entity,
      description: 'City / Town',
    }
  },
  administrative_area_level_1(entity: string): Display {
    return {
      display: entity,
      description: 'Province',
    }
  },
  administrative_area_level_2(entity: string): Display {
    return {
      display: entity,
      description: 'District',
    }
  },
} satisfies {
  [T in MessageTargetType]: ((
    entity: MessageTargetEntities[T],
  ) => Display)
}

// Don't love the code duplication, but w.e. it's easily to make new ones via copy-pasta
const TARGET_GETTERS = {
  async employee(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'employee'>,
  ): Promise<RenderedMessageTargets['employee']> {
    const employee = await TARGET_ENTITY_FETCHERS.employee(trx, target)
    return {
      id: targetId(target),
      target_type: 'employee',
      target_category: 'health_workers',
      ...TARGET_DISPLAYS.employee(employee),
      employee,
    }
  },
  async organization(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'organization'>,
  ): Promise<RenderedMessageTargets['organization']> {
    const organization = await TARGET_ENTITY_FETCHERS.organization(trx, target)
    return {
      id: targetId(target),
      target_type: 'organization',
      target_category: 'organizations',
      ...TARGET_DISPLAYS.organization(organization),
      organization,
    }
  },
  async role(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'role'>,
  ): Promise<RenderedMessageTargets['role']> {
    const role = await TARGET_ENTITY_FETCHERS.role(trx, target)
    return {
      id: targetId(target),
      target_type: 'role',
      target_category: 'health_workers',
      ...TARGET_DISPLAYS.role(role),
      role,
    }
  },
  async organization_category(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'organization_category'>,
  ): Promise<RenderedMessageTargets['organization_category']> {
    const organization_category = await TARGET_ENTITY_FETCHERS
      .organization_category(trx, target)
    return {
      id: targetId(target),
      target_type: 'organization_category',
      target_category: 'organizations',
      ...TARGET_DISPLAYS.organization_category(organization_category),
      organization_category,
    }
  },
  async locality(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'locality'>,
  ): Promise<RenderedMessageTargets['locality']> {
    const locality = await TARGET_ENTITY_FETCHERS.locality(trx, target)
    return {
      id: targetId(target),
      target_type: 'locality',
      target_category: 'regions',
      ...TARGET_DISPLAYS.locality(locality),
      locality,
    }
  },
  async administrative_area_level_1(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'administrative_area_level_1'>,
  ): Promise<RenderedMessageTargets['administrative_area_level_1']> {
    const administrative_area_level_1 = await TARGET_ENTITY_FETCHERS
      .administrative_area_level_1(trx, target)
    return {
      id: targetId(target),
      target_type: 'administrative_area_level_1',
      target_category: 'regions',
      ...TARGET_DISPLAYS.administrative_area_level_1(
        administrative_area_level_1,
      ),
      administrative_area_level_1,
    }
  },
  async administrative_area_level_2(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<'administrative_area_level_2'>,
  ): Promise<RenderedMessageTargets['administrative_area_level_2']> {
    const administrative_area_level_2 = await TARGET_ENTITY_FETCHERS
      .administrative_area_level_2(trx, target)
    return {
      id: targetId(target),
      target_type: 'administrative_area_level_2',
      target_category: 'regions',
      ...TARGET_DISPLAYS.administrative_area_level_2(
        administrative_area_level_2,
      ),
      administrative_area_level_2,
    }
  },
} satisfies {
  [T in MessageTargetType]: ((
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<T>,
  ) => Promise<RenderedMessageTargets[T]>)
}

type TargetSearch = {
  search: string
  excluding_health_worker_id?: string
}

const MESSAGE_CATEGORY_SEARCH = {
  async regions(trx: TrxOrDbOrQueryCreator, { search }: TargetSearch): Promise<
    Array<
      | RenderedMessageTargets['locality']
      | RenderedMessageTargets['administrative_area_level_1']
      | RenderedMessageTargets['administrative_area_level_2']
    >
  > {
    const country = SERVER_COUNTRY
    const {
      localities,
      administrative_areas_level_1,
      administrative_areas_level_2,
    } = await promiseProps({
      localities: addresses.distinctLocalities(trx, {
        country,
        search,
        limit: 20,
      }),
      administrative_areas_level_1: addresses.distinctAdministrativeAreaLevels1(
        trx,
        {
          country,
          search,
          limit: 20,
        },
      ),
      administrative_areas_level_2: addresses.distinctAdministrativeAreaLevels2(
        trx,
        {
          country,
          search,
          limit: 20,
        },
      ),
    })

    return [
      ...localities.map(({ locality }) => ({
        id: locality,
        target_type: 'locality' as const,
        target_category: 'regions' as const,
        ...TARGET_DISPLAYS.locality(locality),
        locality,
      })),
      ...administrative_areas_level_1.map((
        { administrative_area_level_1 },
      ) => ({
        id: administrative_area_level_1,
        target_type: 'administrative_area_level_1' as const,
        target_category: 'regions' as const,
        ...TARGET_DISPLAYS.administrative_area_level_1(
          administrative_area_level_1,
        ),
        administrative_area_level_1,
      })),
      ...administrative_areas_level_2.map((
        { administrative_area_level_2 },
      ) => ({
        id: administrative_area_level_2,
        target_type: 'administrative_area_level_2' as const,
        target_category: 'regions' as const,
        ...TARGET_DISPLAYS.administrative_area_level_2(
          administrative_area_level_2,
        ),
        administrative_area_level_2,
      })),
    ]
  },
  async organizations(trx: TrxOrDbOrQueryCreator, { search }: TargetSearch): Promise<
    Array<
      | RenderedMessageTargets['organization']
      | RenderedMessageTargets['organization_category']
    >
  > {
    const organization_search = await organizations.search(trx, { search }, {
      rows_per_page: 20,
    })

    const organization_results = organization_search.results.map(
      (organization) => ({
        id: organization.id,
        target_type: 'organization' as const,
        target_category: 'organizations' as const,
        ...TARGET_DISPLAYS.organization(organization),
        organization,
      }),
    )

    // TODO, decide whether to do category results here too
    return organization_results
  },
  async health_workers(trx: TrxOrDbOrQueryCreator, { search, excluding_health_worker_id }: TargetSearch): Promise<
    Array<
      | RenderedMessageTargets['role']
      | RenderedMessageTargets['employee']
    >
  > {
    const employees_search = await employees.search(trx, { search, excluding_health_worker_id }, {
      rows_per_page: 20,
    })

    const employee_results = employees_search.results.map((employee) => ({
      id: employee.employee_id,
      target_type: 'employee' as const,
      target_category: 'health_workers' as const,
      ...TARGET_DISPLAYS.employee(employee),
      employee,
    }))

    // TODO, decide whether to do role results here too
    return employee_results
  },
}

export const message_targets = {
  async getTarget<TargetType extends MessageTargetType>(
    trx: TrxOrDbOrQueryCreator,
    target: IntermediateTargetResult<TargetType>,
  ): Promise<RenderedMessageTargets[TargetType]> {
    // deno-lint-ignore no-explicit-any
    return TARGET_GETTERS[target.target_type](trx, target as any) as Promise<
      RenderedMessageTargets[TargetType]
    >
  },
  async getMany(
    trx: TrxOrDbOrQueryCreator,
    targets_record: {
      organization?: string[]
      employee?: string[]
      role?: string[]
      organization_category?: string[]
      locality?: string[]
      administrative_area_level_1?: string[]
      administrative_area_level_2?: string[]
    },
  ): Promise<RenderedMessageTarget[]> {
    const rendered_targets = await pMap(
      entries(targets_record),
      async ([target_type, target_values = []]) => {
        const by_uuid = BY_TARGET_UUID.has(target_type)
        const target_entities = target_values.map(
          (target_string) => ({
            target_type,
            target_uuid: by_uuid ? target_string : undefined,
            target_value: by_uuid ? undefined : target_string,
          }),
        )

        return pMap(target_entities, async (target) => {
          return message_targets.getTarget(trx, target)
        })
      },
    )

    return rendered_targets.flat()
  },
  async searchTargetCategory<
    TargetCategory extends MessageTargetCategory,
  >(
    trx: TrxOrDbOrQueryCreator,
    target_category: TargetCategory,
    opts: TargetSearch,
  ): Promise<RenderedMessageTarget[]> {
    return MESSAGE_CATEGORY_SEARCH[target_category](trx, opts)
  },
}
