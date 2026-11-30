"use client"

import { useEffect, useRef, useState } from "react"

import {
  getRajaOngkirCities,
  getRajaOngkirDistricts,
  getRajaOngkirProvinces,
  RajaOngkirCity,
  RajaOngkirDistrict,
  RajaOngkirProvince,
} from "@lib/data/rajaongkir"
import { clx } from "@medusajs/ui"

type RegionSelectProps = {
  /** Optional form field prefix, e.g. `shipping_address.` for the checkout form. */
  prefix?: string
  initialProvince?: string | null
  initialCity?: string | null
  initialDistrict?: string | null
  initialPostalCode?: string | null
  initialProvinceId?: string | null
  initialCityId?: string | null
  initialDistrictId?: string | null
  disabled?: boolean
}

const selectClass =
  "mt-0 block h-11 w-full appearance-none rounded-lg border border-[#E2E8F0] bg-white px-4 text-sm text-[#0F3B59] transition-colors focus:border-[#0F3B59] focus:outline-none focus:ring-1 focus:ring-[#0F3B59] hover:border-[#0F3B59]/50 disabled:cursor-not-allowed disabled:bg-[#F7FAFC] disabled:text-[#94A3B8]"

const labelClass =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5B7080]"

const RegionSelect = ({
  prefix = "",
  initialProvince,
  initialCity,
  initialDistrict,
  initialPostalCode,
  initialProvinceId,
  initialCityId,
  initialDistrictId,
  disabled = false,
}: RegionSelectProps) => {
  const initial = useRef({
    province: initialProvince ?? "",
    city: initialCity ?? "",
    district: initialDistrict ?? "",
  })

  const [provinces, setProvinces] = useState<RajaOngkirProvince[]>([])
  const [cities, setCities] = useState<RajaOngkirCity[]>([])
  const [districts, setDistricts] = useState<RajaOngkirDistrict[]>([])

  const [provinceId, setProvinceId] = useState(initialProvinceId ?? "")
  const [cityId, setCityId] = useState(initialCityId ?? "")
  const [districtId, setDistrictId] = useState(initialDistrictId ?? "")

  const [provinceName, setProvinceName] = useState(initialProvince ?? "")
  const [cityName, setCityName] = useState(initialCity ?? "")
  const [districtName, setDistrictName] = useState(initialDistrict ?? "")
  const [postalCode, setPostalCode] = useState(initialPostalCode ?? "")

  const [loadingProvinces, setLoadingProvinces] = useState(false)
  const [loadingCities, setLoadingCities] = useState(false)
  const [loadingDistricts, setLoadingDistricts] = useState(false)

  // Load provinces once.
  useEffect(() => {
    let active = true
    setLoadingProvinces(true)

    getRajaOngkirProvinces()
      .then((list) => {
        if (!active) {
          return
        }
        setProvinces(list)
        setProvinceId((current) => {
          if (current) {
            return current
          }
          const match = list.find(
            (province) => province.province === initial.current.province
          )
          return match?.province_id ?? ""
        })
      })
      .finally(() => {
        if (active) {
          setLoadingProvinces(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  // Keep the province name aligned with the selected province id.
  useEffect(() => {
    if (!provinceId) {
      return
    }
    const match = provinces.find((province) => province.province_id === provinceId)
    if (match) {
      setProvinceName(match.province)
    }
  }, [provinceId, provinces])

  // Load cities whenever the province changes.
  useEffect(() => {
    if (!provinceId) {
      setCities([])
      return
    }

    let active = true
    setLoadingCities(true)

    getRajaOngkirCities(provinceId)
      .then((list) => {
        if (!active) {
          return
        }
        setCities(list)
        setCityId((current) => {
          if (current && list.some((city) => city.city_id === current)) {
            return current
          }
          const match = list.find((city) => city.city_name === cityName)
          return match?.city_id ?? ""
        })
      })
      .finally(() => {
        if (active) {
          setLoadingCities(false)
        }
      })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceId])

  // Keep the city name aligned and seed the postal code.
  useEffect(() => {
    if (!cityId) {
      return
    }
    const match = cities.find((city) => city.city_id === cityId)
    if (match) {
      setCityName(match.city_name)
      setPostalCode((current) => current || match.postal_code || "")
    }
  }, [cityId, cities])

  // Load districts whenever the city changes.
  useEffect(() => {
    if (!cityId) {
      setDistricts([])
      return
    }

    let active = true
    setLoadingDistricts(true)

    getRajaOngkirDistricts(cityId)
      .then((list) => {
        if (!active) {
          return
        }
        setDistricts(list)
        setDistrictId((current) => {
          if (current && list.some((district) => district.district_id === current)) {
            return current
          }
          const match = list.find(
            (district) => district.district_name === districtName
          )
          return match?.district_id ?? ""
        })
      })
      .finally(() => {
        if (active) {
          setLoadingDistricts(false)
        }
      })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId])

  // Keep the district name aligned and refine the postal code.
  useEffect(() => {
    if (!districtId) {
      return
    }
    const match = districts.find((district) => district.district_id === districtId)
    if (match) {
      setDistrictName(match.district_name)
      setPostalCode((current) => current || match.postal_code || "")
    }
  }, [districtId, districts])

  const handleProvinceChange = (value: string) => {
    setProvinceId(value)
    setCityId("")
    setCityName("")
    setDistrictId("")
    setDistrictName("")
    setDistricts([])
    setPostalCode("")
  }

  const handleCityChange = (value: string) => {
    setCityId(value)
    setDistrictId("")
    setDistrictName("")
    setPostalCode("")
  }

  const handleDistrictChange = (value: string) => {
    setDistrictId(value)
  }

  return (
    <div className="flex flex-col gap-y-2">
      <div className="grid grid-cols-1 gap-2 small:grid-cols-2">
        <div className="flex flex-col gap-y-1">
          <span className={labelClass}>Provinsi</span>
          <select
            className={selectClass}
            value={provinceId}
            onChange={(event) => handleProvinceChange(event.target.value)}
            disabled={disabled || loadingProvinces}
            data-testid={`${prefix}province-select`}
          >
            <option value="">
              {loadingProvinces ? "Memuat provinsi…" : "Pilih provinsi"}
            </option>
            {provinces.map((province) => (
              <option key={province.province_id} value={province.province_id}>
                {province.province}
              </option>
            ))}
          </select>
          <input type="hidden" name={`${prefix}province`} value={provinceName} />
          <input type="hidden" name={`${prefix}province_id`} value={provinceId} />
        </div>

        <div className="flex flex-col gap-y-1">
          <span className={labelClass}>Kota / Kabupaten</span>
          <select
            className={selectClass}
            value={cityId}
            onChange={(event) => handleCityChange(event.target.value)}
            disabled={disabled || !provinceId || loadingCities}
            data-testid={`${prefix}city-select`}
          >
            <option value="">
              {loadingCities ? "Memuat kota…" : "Pilih kota / kabupaten"}
            </option>
            {cities.map((city) => (
              <option key={city.city_id} value={city.city_id}>
                {city.type ? `${city.type} ${city.city_name}` : city.city_name}
              </option>
            ))}
          </select>
          <input type="hidden" name={`${prefix}city`} value={cityName} />
          <input type="hidden" name={`${prefix}city_id`} value={cityId} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 small:grid-cols-2">
        <div className="flex flex-col gap-y-1">
          <span className={labelClass}>Kecamatan</span>
          <select
            className={selectClass}
            value={districtId}
            onChange={(event) => handleDistrictChange(event.target.value)}
            disabled={disabled || !cityId || loadingDistricts}
            data-testid={`${prefix}district-select`}
          >
            <option value="">
              {loadingDistricts ? "Memuat kecamatan…" : "Pilih kecamatan"}
            </option>
            {districts.map((district) => (
              <option key={district.district_id} value={district.district_id}>
                {district.district_name}
              </option>
            ))}
          </select>
          <input type="hidden" name={`${prefix}district`} value={districtName} />
          <input
            type="hidden"
            name={`${prefix}district_id`}
            value={districtId}
          />
        </div>

        <div className="flex flex-col gap-y-1">
          <span className={labelClass}>Kode Pos</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            name={`${prefix}postal_code`}
            value={postalCode}
            onChange={(event) => setPostalCode(event.target.value)}
            disabled={disabled}
            required
            className={clx(selectClass, "appearance-none")}
            data-testid={`${prefix}postal-code-input`}
          />
        </div>
      </div>
    </div>
  )
}

export default RegionSelect
